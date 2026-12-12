import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createClient } from '@supabase/supabase-js';
import { createApiApp } from '../../server.ts';
import {
  closeDatabase,
  getStorageRuntimeInfo,
  hashProfileKey,
  resolveSupabaseConfig,
  saveMediaBuffer,
  signMediaUrl,
  verifySupabaseLiveConnection,
} from './database.ts';
import { getProductById } from '../lib/storyProductEngine.ts';

/**
 * Real, zero-mock end-to-end verification suite against a live Supabase project.
 * Run with: npm run test:supabase-live
 *
 * Prerequisites in environment / Settings > Secrets:
 *   SUPABASE_URL=https://<project-ref>.supabase.co
 *   SUPABASE_SECRET_KEY=<secret or service_role key>
 *   SUPABASE_MEDIA_BUCKET=hikaya-media  (Private bucket)
 *   And supabase/schema.sql executed in Supabase SQL Editor.
 */

let baseUrl = '';
let serverHandle: ReturnType<ReturnType<typeof createApiApp>['listen']> | null = null;
let prevStripeKey: string | undefined;

test.before(async () => {
  const cfg = resolveSupabaseConfig();
  if (!cfg.configured) {
    throw new Error(
      `Live Supabase test cannot run because Secrets are missing or invalid. ` +
        `Set SUPABASE_URL and SUPABASE_SECRET_KEY (and SUPABASE_MEDIA_BUCKET=hikaya-media). ` +
        `Details: ${cfg.configNote ?? 'SUPABASE_URL or SUPABASE_SECRET_KEY is empty.'}`,
    );
  }

  // Isolate Stripe during the live Supabase DB/Storage test so no real Stripe Checkout sessions are created
  prevStripeKey = process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_SECRET_KEY;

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
  if (prevStripeKey !== undefined) {
    process.env.STRIPE_SECRET_KEY = prevStripeKey;
  }
});

test('1) Live Supabase connectivity, all 4 schema tables, and Private hikaya-media bucket', async () => {
  const runtime = getStorageRuntimeInfo();
  assert.equal(runtime.engine, 'supabase');
  assert.equal(runtime.supabaseConfigured, true);
  assert.equal(runtime.mediaBucket, 'hikaya-media');

  const live = await verifySupabaseLiveConnection();
  assert.equal(live.configured, true, `Supabase config issues: ${live.issues.join('; ')}`);
  assert.equal(live.reachable, true, `Supabase unreachable: ${live.issues.join('; ')}`);
  assert.equal(
    live.tablesReady,
    true,
    `Missing tables (${live.missingTables.join(', ')}). Run supabase/schema.sql in Supabase SQL Editor.`,
  );
  assert.equal(
    live.bucketExists,
    true,
    `Storage bucket "${live.bucketName}" does not exist. Create it in Supabase Storage as Private.`,
  );
  assert.equal(
    live.bucketIsPrivate,
    true,
    `Storage bucket "${live.bucketName}" MUST be Private (public = false) to protect child photos and audio.`,
  );
  assert.deepEqual(live.issues, []);

  // Also verify HTTP /api/health?deep=1 reports the exact same live verification status
  const healthRes = await fetch(`${baseUrl}/api/health?deep=1`);
  assert.equal(healthRes.status, 200);
  const health = (await healthRes.json()) as {
    storage: { engine: string; mediaBucket: string };
    liveCheck: { reachable: boolean; tablesReady: boolean; bucketExists: boolean; bucketIsPrivate: boolean };
  };
  assert.equal(health.storage.engine, 'supabase');
  assert.equal(health.storage.mediaBucket, 'hikaya-media');
  assert.equal(health.liveCheck.reachable, true);
  assert.equal(health.liveCheck.tablesReady, true);
  assert.equal(health.liveCheck.bucketExists, true);
  assert.equal(health.liveCheck.bucketIsPrivate, true);
});

test('2) Live Supabase CRUD, tokenized cross-device access, Private Storage signed media, and post-restart survival', async () => {
  const cfg = resolveSupabaseConfig();
  const cleanupClient = createClient(cfg.url, cfg.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const testProfileKey = `prof_live_${crypto.randomBytes(16).toString('hex')}`;
  const profileKeyHash = hashProfileKey(testProfileKey);
  const goldenApple = getProductById('golden-apple');
  let createdOrderId: string | null = null;
  let createdExpId: string | null = null;
  let uploadedFilename: string | null = null;

  try {
    // A) Create & fulfill order into real Supabase tables
    const createRes = await fetch(`${baseUrl}/api/checkout/create-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Profile-Key': testProfileKey,
      },
      body: JSON.stringify({
        productId: 'golden-apple',
        offerId: 'story_plus_game',
        currency: 'SAR',
        child: {
          name: 'سامي',
          age: 7,
          gender: 'boy',
          interest: 'النجوم والكتب',
          avatarUrl: '',
          avatarLabel: 'سامي',
          hasCustomPhoto: false,
        },
        learningGoal: goldenApple.defaultGoalAr,
        autoGenerateChildScenes: false,
      }),
    });
    assert.equal(createRes.status, 200);
    const created = (await createRes.json()) as { orderId: string };
    createdOrderId = created.orderId;

    const fulfillRes = await fetch(`${baseUrl}/api/checkout/demo-fulfill`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Profile-Key': testProfileKey,
      },
      body: JSON.stringify({ orderId: createdOrderId }),
    });
    assert.equal(fulfillRes.status, 200);
    const fulfilled = (await fulfillRes.json()) as {
      experience: { id: string; storyPages: unknown[] };
    };
    createdExpId = fulfilled.experience.id;
    assert.equal(fulfilled.experience.storyPages.length, 4);

    // B) Mint share token & persist child progress in real Supabase
    const shareRes = await fetch(`${baseUrl}/api/experiences/${encodeURIComponent(createdExpId)}/share-link`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Profile-Key': testProfileKey,
      },
      body: JSON.stringify({}),
    });
    assert.equal(shareRes.status, 200);
    const { shareUrlPath } = (await shareRes.json()) as { shareUrlPath: string };
    const token = new URL(`http://localhost${shareUrlPath}`).searchParams.get('token');
    assert.ok(token && token.length >= 24);

    const patchRes = await fetch(`${baseUrl}/api/experiences/${encodeURIComponent(createdExpId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        chosenStoryBranch: 'a',
        completedStory: true,
        completedGame: true,
        gameScore: 5,
        gameMaxScore: 5,
      }),
    });
    assert.equal(patchRes.status, 200);

    // C) Upload real PNG bytes to Private Supabase Storage bucket & verify signed-only access
    const samplePng = Buffer.from(
      '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8cfc000000301010018dd8db00000000049454e44ae426082',
      'hex',
    );
    const canonicalMediaUrl = await saveMediaBuffer('livetest', 'png', samplePng);
    assert.ok(canonicalMediaUrl.startsWith('/api/media/livetest_'));
    uploadedFilename = canonicalMediaUrl.slice('/api/media/'.length);

    // Verify file physically exists in Supabase Storage bucket
    const storageCheck = await cleanupClient.storage.from(cfg.bucket).download(uploadedFilename);
    assert.equal(storageCheck.error, null, `Expected media in Supabase Storage bucket "${cfg.bucket}"`);

    // Unsigned direct request MUST fail with 403
    const unsignedRes = await fetch(`${baseUrl}${canonicalMediaUrl}`);
    assert.equal(unsignedRes.status, 403);

    // Signed URL MUST succeed with private no-store cache headers and exact bytes
    const signedMediaUrl = signMediaUrl(canonicalMediaUrl, 300);
    const signedRes = await fetch(`${baseUrl}${signedMediaUrl}`);
    assert.equal(signedRes.status, 200);
    assert.equal(signedRes.headers.get('cache-control'), 'private, no-store');
    assert.equal(signedRes.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(signedRes.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(Buffer.from(await signedRes.arrayBuffer()), samplePng);

    // D) Simulate server restart and verify data + media survive from live Supabase
    await closeDatabase();

    const afterRestartExpRes = await fetch(
      `${baseUrl}/api/experiences/${encodeURIComponent(createdExpId)}?token=${encodeURIComponent(token)}`,
    );
    assert.equal(afterRestartExpRes.status, 200);
    const afterRestartExp = (await afterRestartExpRes.json()) as {
      experience: { id: string; completedStory: boolean; completedGame: boolean; gameScore: number };
    };
    assert.equal(afterRestartExp.experience.id, createdExpId);
    assert.equal(afterRestartExp.experience.completedStory, true);
    assert.equal(afterRestartExp.experience.completedGame, true);
    assert.equal(afterRestartExp.experience.gameScore, 5);

    const afterRestartMediaRes = await fetch(`${baseUrl}${signedMediaUrl}`);
    assert.equal(afterRestartMediaRes.status, 200);
    assert.deepEqual(Buffer.from(await afterRestartMediaRes.arrayBuffer()), samplePng);
  } finally {
    // Clean up test artifacts from live Supabase so no junk remains in production DB/Storage
    if (uploadedFilename) {
      await cleanupClient.storage.from(cfg.bucket).remove([uploadedFilename]);
      await cleanupClient.from('media_blobs').delete().eq('filename', uploadedFilename);
    }
    if (createdExpId) {
      await cleanupClient.from('experiences').delete().eq('id', createdExpId);
    }
    if (createdOrderId) {
      await cleanupClient.from('orders').delete().eq('id', createdOrderId);
    }
    await cleanupClient.from('parent_profiles').delete().eq('profile_key_hash', profileKeyHash);
  }
});
