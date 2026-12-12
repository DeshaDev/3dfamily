import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

// Isolate DB in a temporary directory BEFORE importing server/database
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hikaya-api-test-'));
process.env.DATA_DIR = tempDir;
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SECRET_KEY;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.STRIPE_SECRET_KEY;

const { createApiApp } = await import('../../server.ts');
const {
  closeDatabase,
  createSupabaseRepository,
  isMissingSupabaseTableError,
  isValidSupabaseUrl,
  resolveSupabaseConfig,
  saveMediaBuffer,
  signMediaUrl,
  verifySignedMediaRequest,
} = await import('./database.ts');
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

  // 8) Save media blob in DB and verify /api/media requires valid expiring HMAC signature + private cache headers
  const sampleWavBytes = Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'binary');
  const mediaUrl = await saveMediaBuffer('audio', 'wav', sampleWavBytes);
  assert.ok(mediaUrl.startsWith('/api/media/audio_'));
  const mediaFilename = mediaUrl.slice('/api/media/'.length);

  // Unsigned request MUST be blocked with HTTP 403
  const unsignedMediaRes = await fetch(`${baseUrl}${mediaUrl}`);
  assert.equal(unsignedMediaRes.status, 403);

  // Tampered signature MUST be blocked with HTTP 403
  const signedMediaUrl = signMediaUrl(mediaUrl, 300);
  const tamperedMediaUrl = `${signedMediaUrl.slice(0, -1)}${signedMediaUrl.endsWith('0') ? '1' : '0'}`;
  const tamperedMediaRes = await fetch(`${baseUrl}${tamperedMediaUrl}`);
  assert.equal(tamperedMediaRes.status, 403);

  // Expired signature MUST be blocked with HTTP 403
  const parsedSigned = new URL(`http://localhost${signedMediaUrl}`);
  const expParam = parsedSigned.searchParams.get('exp');
  const sigParam = parsedSigned.searchParams.get('sig');
  assert.equal(verifySignedMediaRequest(mediaFilename, expParam, sigParam), true);
  assert.equal(verifySignedMediaRequest(mediaFilename, expParam, sigParam, Number(expParam) + 10), false);
  const expiredMediaRes = await fetch(`${baseUrl}${mediaUrl}?exp=1000000000&sig=${sigParam}`);
  assert.equal(expiredMediaRes.status, 403);

  // Valid signed URL succeeds with strict private no-store caching and exact bytes
  const mediaRes = await fetch(`${baseUrl}${signedMediaUrl}`);
  assert.equal(mediaRes.status, 200);
  assert.equal(mediaRes.headers.get('cache-control'), 'private, no-store');
  assert.equal(mediaRes.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(mediaRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(mediaRes.headers.get('content-type'), 'audio/wav');
  const returnedBytes = Buffer.from(await mediaRes.arrayBuffer());
  assert.deepEqual(returnedBytes, sampleWavBytes);

  // Path traversal attempt must be rejected
  const traversalRes = await fetch(`${baseUrl}/api/media/..%2F..%2Fpackage.json`);
  assert.equal(traversalRes.status, 403);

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

  const afterRestartMediaRes = await fetch(`${baseUrl}${signedMediaUrl}`);
  assert.equal(afterRestartMediaRes.status, 200);
  assert.equal(afterRestartMediaRes.headers.get('cache-control'), 'private, no-store');
  const afterRestartBytes = Buffer.from(await afterRestartMediaRes.arrayBuffer());
  assert.deepEqual(afterRestartBytes, sampleWavBytes);
});

test('GET /api/health?deep=1 reports unconfigured live Supabase probe cleanly without pretending it is ready', async () => {
  const res = await fetch(`${baseUrl}/api/health?deep=1`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    ok: boolean;
    storage: { engine: string; mediaBucket: string };
    liveCheck?: {
      configured: boolean;
      reachable: boolean;
      tablesReady: boolean;
      bucketName: string;
      bucketExists: boolean;
      bucketIsPrivate: boolean;
      issues: string[];
    };
  };
  assert.equal(body.ok, true);
  assert.equal(body.storage.engine, 'sqlite_local');
  assert.equal(body.storage.mediaBucket, 'hikaya-media');
  assert.equal(body.liveCheck?.configured, false);
  assert.equal(body.liveCheck?.reachable, false);
  assert.equal(body.liveCheck?.tablesReady, false);
  assert.equal(body.liveCheck?.bucketName, 'hikaya-media');
  assert.equal(body.liveCheck?.bucketExists, false);
  assert.ok((body.liveCheck?.issues.length ?? 0) >= 1);
});

test('Supabase config rejects accidentally pasted publishable keys, warns on uppercase bucket names like HeroKids, and detects missing table errors', () => {
  assert.equal(isValidSupabaseUrl('sb_publishable_example_not_a_url'), false);
  assert.equal(isValidSupabaseUrl('https://abcdefghijklmno.supabase.co'), true);
  assert.equal(
    isMissingSupabaseTableError(
      new Error("Could not find the table 'public.parent_profiles' in the schema cache"),
    ),
    true,
  );
  assert.equal(isMissingSupabaseTableError(new Error('network timeout')), false);

  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SECRET_KEY;
  const prevBucket = process.env.SUPABASE_MEDIA_BUCKET;
  try {
    process.env.SUPABASE_URL = 'sb_publishable_wrong_value';
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_dummy_test_value';
    const invalidCfg = resolveSupabaseConfig();
    assert.equal(invalidCfg.configured, false);
    assert.ok(invalidCfg.configNote?.includes('SUPABASE_URL'));

    process.env.SUPABASE_URL = 'https://abcdefghijklmno.supabase.co';
    process.env.SUPABASE_MEDIA_BUCKET = 'HeroKids';
    const uppercaseBucketCfg = resolveSupabaseConfig();
    assert.equal(uppercaseBucketCfg.configured, true);
    assert.equal(uppercaseBucketCfg.bucket, 'hikaya-media');
    assert.ok(uppercaseBucketCfg.configNote?.includes('HeroKids'));
    assert.ok(uppercaseBucketCfg.configNote?.includes('hikaya-media'));

    process.env.SUPABASE_MEDIA_BUCKET = 'hikaya-media';
    const validCfg = resolveSupabaseConfig();
    assert.equal(validCfg.configured, true);
    assert.equal(validCfg.bucket, 'hikaya-media');
    assert.equal(validCfg.configNote, undefined);
  } finally {
    if (prevUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = prevKey;
    if (prevBucket === undefined) delete process.env.SUPABASE_MEDIA_BUCKET;
    else process.env.SUPABASE_MEDIA_BUCKET = prevBucket;
  }
});

test('Supabase repository performs table CRUD and private Storage media upload/download with table fallback', async () => {
  const tables: Record<string, Map<string, Record<string, unknown>>> = {
    parent_profiles: new Map(),
    orders: new Map(),
    experiences: new Map(),
    media_blobs: new Map(),
  };
  const bucketFiles = new Map<string, { data: Buffer; contentType: string }>();
  let storageEnabled = true;

  const mockClient = {
    storage: {
      createBucket: async () => ({ error: storageEnabled ? null : { message: 'storage disabled' } }),
      from: () => ({
        upload: async (file: string, buf: Buffer, opts?: { contentType?: string }) => {
          if (!storageEnabled) return { error: { message: 'bucket unavailable' } };
          bucketFiles.set(file, {
            data: Buffer.from(buf),
            contentType: opts?.contentType ?? 'application/octet-stream',
          });
          return { error: null };
        },
        download: async (file: string) => {
          const hit = bucketFiles.get(file);
          if (!hit) return { data: null, error: { message: 'not found' } };
          return {
            data: new Blob([new Uint8Array(hit.data)], { type: hit.contentType }),
            error: null,
          };
        },
      }),
    },
    from: (tableName: string) => {
      const store = tables[tableName];
      const pk =
        tableName === 'parent_profiles'
          ? 'profile_key_hash'
          : tableName === 'media_blobs'
            ? 'filename'
            : 'id';

      return {
        upsert: async (row: Record<string, unknown>) => {
          store.set(String(row[pk]), { ...row });
          return { error: null };
        },
        insert: async (row: Record<string, unknown>) => {
          store.set(String(row[pk]), { ...row });
          return { error: null };
        },
        update: (fields: Record<string, unknown>) => ({
          eq: async (col: string, val: unknown) => {
            for (const [k, existing] of store.entries()) {
              if (existing[col] === val) store.set(k, { ...existing, ...fields });
            }
            return { error: null };
          },
        }),
        select: () => ({
          eq: (col: string, val: unknown) => ({
            maybeSingle: async () => {
              for (const row of store.values()) {
                if (row[col] === val) return { data: row, error: null };
              }
              return { data: null, error: null };
            },
            order: () => ({
              limit: async () => {
                const matched = [...store.values()].filter((r) => r[col] === val);
                return { data: matched, error: null };
              },
            }),
          }),
        }),
      };
    },
  };

  const repo = createSupabaseRepository(
    'https://demo.supabase.co',
    'sb_secret_mock',
    'hikaya-media',
    mockClient as unknown as import('@supabase/supabase-js').SupabaseClient,
  );
  assert.equal(repo.engine, 'supabase');
  await repo.init();

  // 1) Parent profile upsert & fetch
  await repo.upsertParentProfileRow({
    profile_key_hash: 'hash_abc',
    child_json: JSON.stringify({ name: 'سامي', age: 7 }),
    prepaid_credits: 2,
    updated_at: '2026-12-12T00:00:00.000Z',
  });
  const prof = await repo.getParentProfileRow('hash_abc');
  assert.equal(prof?.prepaid_credits, 2);

  // 2) Order insert & mark fulfilled
  await repo.insertOrderRow({
    id: 'ORD-1111',
    profile_key_hash: 'hash_abc',
    payment_status: 'pending',
    stripe_session_id: 'cs_test_1',
  });
  await repo.markOrderFulfilledRow('ORD-1111', 'EXP-2222', '2026-12-12T00:01:00.000Z');
  const order = await repo.getOrderByIdRow('ORD-1111');
  assert.equal(order?.payment_status, 'paid');
  assert.equal(order?.experience_id, 'EXP-2222');

  // 3) Experience insert, update & list
  await repo.insertExperienceRow({
    id: 'EXP-2222',
    profile_key_hash: 'hash_abc',
    title_ar: 'مغامرة سامي',
    completed_game: 0,
  });
  await repo.updateExperienceRow('EXP-2222', { completed_game: 1, game_score: 4 });
  const expRow = await repo.getExperienceRowById('EXP-2222');
  assert.equal(expRow?.completed_game, 1);
  const listed = await repo.listExperienceRowsByProfileHash('hash_abc');
  assert.equal(listed.length, 1);

  // 4) Private Storage bucket media upload & download
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  await repo.saveMedia('scene_test.png', 'image/png', pngBytes);
  const fetchedFromBucket = await repo.getMedia('scene_test.png');
  assert.deepEqual(fetchedFromBucket?.data, pngBytes);
  assert.equal(fetchedFromBucket?.mimeType, 'image/png');

  // 5) Fallback to media_blobs table when Storage bucket is unavailable
  storageEnabled = false;
  const fallbackRepo = createSupabaseRepository(
    'https://demo.supabase.co',
    'sb_secret_mock',
    'hikaya-media',
    mockClient as unknown as import('@supabase/supabase-js').SupabaseClient,
  );
  const wavBytes = Buffer.from('RIFF\x24\x00\x00\x00WAVE', 'binary');
  await fallbackRepo.saveMedia('audio_fallback.wav', 'audio/wav', wavBytes);
  const fetchedFromTable = await fallbackRepo.getMedia('audio_fallback.wav');
  assert.deepEqual(fetchedFromTable?.data, wavBytes);
  assert.equal(fetchedFromTable?.mimeType, 'audio/wav');
});

