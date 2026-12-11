import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

// Isolate DB in a temporary directory BEFORE importing server/database
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hikaya-api-test-'));
process.env.DATA_DIR = tempDir;
delete process.env.DATABASE_URL;
delete process.env.STRIPE_SECRET_KEY;

const { createApiApp } = await import('../../server.ts');
const { closeDatabase, saveMediaBuffer } = await import('./database.ts');
const { getProductById } = await import('../lib/storyProductEngine.ts');

const VALID_OWNER_KEY = 'prof_a1b2c3d4e5f60718293a4b5c6d7e8f90';
const OTHER_USER_KEY = 'prof_ffeeddccbbaa99887766554433221100';

let baseUrl = '';
let serverHandle: ReturnType<ReturnType<typeof createApiApp>['listen']> | null = null;

test.before(async () => {
  const app = createApiApp();
  await new Promise<void>((resolve) => {
    serverHandle = app.listen(0, '127.0.0.1', () => {
      const addr = serverHandle!.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (serverHandle) {
    await new Promise<void>((resolve) => serverHandle!.close(() => resolve()));
  }
  await closeDatabase();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('GET /api/config/payments reports storage runtime without leaking secrets', async () => {
  const res = await fetch(`${baseUrl}/api/config/payments`);
  assert.equal(res.status, 200);
  const data = (await res.json()) as {
    storage?: { engine: string; mediaStoredInDatabase: boolean };
    currencies?: unknown[];
  };
  assert.equal(data.storage?.engine, 'sqlite_local');
  assert.equal(data.storage?.mediaStoredInDatabase, true);
  assert.ok(Array.isArray(data.currencies) && data.currencies.length >= 3);
});

test('rejects weak profile keys with HTTP 400', async () => {
  const res = await fetch(`${baseUrl}/api/profile`, {
    headers: { 'X-Profile-Key': 'short_key_123' },
  });
  assert.equal(res.status, 400);

  const legacyRes = await fetch(`${baseUrl}/api/profile/too-short`);
  assert.equal(legacyRes.status, 400);
});

test('checkout ownership, redacted profile listings, tokenized access, progress persistence, and simulated restart survival', async () => {
  const goldenApple = getProductById('golden-apple');
  // 1) Create an order (exact default goal so deterministic template runs instantaneously without external API calls)
  const createRes = await fetch(`${baseUrl}/api/checkout/create-session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Profile-Key': VALID_OWNER_KEY,
    },
    body: JSON.stringify({
      productId: 'golden-apple',
      offerId: 'story_plus_game',
      currency: 'SAR',
      child: {
        name: 'سامي',
        age: 7,
        gender: 'boy',
        interest: 'الفضاء والديناصورات',
        avatarUrl: '',
        avatarLabel: 'سامي',
        hasCustomPhoto: false,
      },
      learningGoal: goldenApple.defaultGoalAr,
      autoGenerateChildScenes: false,
    }),
  });
  assert.equal(createRes.status, 200);
  const created = (await createRes.json()) as { mode: string; orderId: string };
  assert.equal(created.mode, 'stripe_unconfigured');
  assert.ok(created.orderId.startsWith('ORD-'));

  // 2) Another user MUST NOT be able to fulfill the owner's order
  const forbiddenFulfill = await fetch(`${baseUrl}/api/checkout/demo-fulfill`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Profile-Key': OTHER_USER_KEY,
    },
    body: JSON.stringify({ orderId: created.orderId }),
  });
  assert.equal(forbiddenFulfill.status, 403);

  // 3) Owner fulfills the order
  const fulfillRes = await fetch(`${baseUrl}/api/checkout/demo-fulfill`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Profile-Key': VALID_OWNER_KEY,
    },
    body: JSON.stringify({ orderId: created.orderId }),
  });
  assert.equal(fulfillRes.status, 200);
  const fulfilled = (await fulfillRes.json()) as {
    mode: string;
    experience: {
      id: string;
      storySource: string;
      child: { name: string };
      storyPages: unknown[];
    };
  };
  assert.equal(fulfilled.mode, 'fulfilled');
  assert.equal(fulfilled.experience.child.name, 'سامي');
  assert.equal(fulfilled.experience.storySource, 'template');
  assert.equal(fulfilled.experience.storyPages.length, 4);
  const expId = fulfilled.experience.id;

  // 4) GET /api/profile MUST NEVER leak accessToken or shareUrlPath in experience listings
  const profileRes = await fetch(`${baseUrl}/api/profile`, {
    headers: { 'X-Profile-Key': VALID_OWNER_KEY },
  });
  assert.equal(profileRes.status, 200);
  const profileData = (await profileRes.json()) as {
    experiences: Array<Record<string, unknown>>;
  };
  assert.equal(profileData.experiences.length, 1);
  assert.equal(profileData.experiences[0].id, expId);
  assert.equal(profileData.experiences[0].accessToken, undefined);
  assert.equal(profileData.experiences[0].shareUrlPath, undefined);
  assert.equal(profileData.experiences[0].profileKey, undefined);

  // 5) Explicit share-link endpoint rejects non-owners and serves tokenized URL to owner
  const unauthorizedShare = await fetch(`${baseUrl}/api/experiences/${encodeURIComponent(expId)}/share-link`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Profile-Key': OTHER_USER_KEY,
    },
    body: JSON.stringify({}),
  });
  assert.equal(unauthorizedShare.status, 403);

  const ownerShareRes = await fetch(`${baseUrl}/api/experiences/${encodeURIComponent(expId)}/share-link`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Profile-Key': VALID_OWNER_KEY,
    },
    body: JSON.stringify({}),
  });
  assert.equal(ownerShareRes.status, 200);
  const sharePayload = (await ownerShareRes.json()) as { shareUrlPath: string };
  assert.ok(sharePayload.shareUrlPath.includes(`exp=${expId}`));
  const token = new URL(`http://localhost${sharePayload.shareUrlPath}`).searchParams.get('token');
  assert.ok(token && token.length >= 24);

  // 6) Cross-device fetch with WRONG or MISSING token fails; VALID token succeeds without X-Profile-Key
  const badTokenRes = await fetch(`${baseUrl}/api/experiences/${encodeURIComponent(expId)}?token=wrongtoken`);
  assert.equal(badTokenRes.status, 404);

  const noAuthRes = await fetch(`${baseUrl}/api/experiences/${encodeURIComponent(expId)}`);
  assert.equal(noAuthRes.status, 404);

  const validTokenRes = await fetch(
    `${baseUrl}/api/experiences/${encodeURIComponent(expId)}?token=${encodeURIComponent(token)}`,
  );
  assert.equal(validTokenRes.status, 200);
  const fetchedViaToken = (await validTokenRes.json()) as {
    experience: { id: string; accessToken?: string };
  };
  assert.equal(fetchedViaToken.experience.id, expId);
  assert.equal(fetchedViaToken.experience.accessToken, undefined);

  // 7) PATCH progress (branch choice, story completion, game score) using token
  const patchRes = await fetch(`${baseUrl}/api/experiences/${encodeURIComponent(expId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token,
      chosenStoryBranch: 'b',
      completedStory: true,
      completedGame: true,
      gameScore: 4,
      gameMaxScore: 5,
    }),
  });
  assert.equal(patchRes.status, 200);

  // 8) Save media blob in DB and verify /api/media serves exact bytes + security headers
  const sampleWavBytes = Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'binary');
  const mediaUrl = await saveMediaBuffer('audio', 'wav', sampleWavBytes);
  assert.ok(mediaUrl.startsWith('/api/media/audio_'));

  const mediaRes = await fetch(`${baseUrl}${mediaUrl}`);
  assert.equal(mediaRes.status, 200);
  assert.equal(mediaRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(mediaRes.headers.get('content-type'), 'audio/wav');
  const returnedBytes = Buffer.from(await mediaRes.arrayBuffer());
  assert.deepEqual(returnedBytes, sampleWavBytes);

  // Path traversal attempt must be rejected
  const traversalRes = await fetch(`${baseUrl}/api/media/..%2F..%2Fpackage.json`);
  assert.equal(traversalRes.status, 404);

  // 9) SIMULATE SERVER RESTART: close DB connection pool/handle and re-open transparently on next request
  await closeDatabase();

  const afterRestartExpRes = await fetch(
    `${baseUrl}/api/experiences/${encodeURIComponent(expId)}?token=${encodeURIComponent(token)}`,
  );
  assert.equal(afterRestartExpRes.status, 200);
  const afterRestartData = (await afterRestartExpRes.json()) as {
    experience: {
      id: string;
      chosenStoryBranch: string;
      completedStory: boolean;
      completedGame: boolean;
      gameScore: number;
      gameMaxScore: number;
    };
  };
  assert.equal(afterRestartData.experience.id, expId);
  assert.equal(afterRestartData.experience.chosenStoryBranch, 'b');
  assert.equal(afterRestartData.experience.completedStory, true);
  assert.equal(afterRestartData.experience.completedGame, true);
  assert.equal(afterRestartData.experience.gameScore, 4);
  assert.equal(afterRestartData.experience.gameMaxScore, 5);

  const afterRestartMediaRes = await fetch(`${baseUrl}${mediaUrl}`);
  assert.equal(afterRestartMediaRes.status, 200);
  const afterRestartBytes = Buffer.from(await afterRestartMediaRes.arrayBuffer());
  assert.deepEqual(afterRestartBytes, sampleWavBytes);
});
