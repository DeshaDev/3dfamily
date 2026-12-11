import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';
import type {
  ChildProfile,
  CustomGameScenario,
  MarketCurrencyId,
  OfferTierId,
  ParentSummaryPayload,
  PaymentStatus,
  PersonalizedStoryPage,
  ProductTemplateId,
  PurchasedExperience,
  StorySource,
} from '../lib/storyProductEngine.ts';

export interface StoredParentProfile {
  profileKeyHash: string;
  child: ChildProfile;
  prepaidCredits: number;
  updatedAt: string;
}

export interface StoredOrderDraft {
  productId: ProductTemplateId;
  offerId: OfferTierId;
  currency: MarketCurrencyId;
  child: ChildProfile;
  learningGoal: string;
  autoGenerateChildScenes?: boolean;
  upgradeExperienceId?: string;
}

export interface StoredOrder {
  id: string;
  profileKeyHash: string;
  productId: ProductTemplateId;
  offerId: OfferTierId;
  currency: MarketCurrencyId;
  amountMinor: number;
  amountFormatted: string;
  paymentProvider: 'stripe' | 'credit' | 'demo_preview';
  paymentStatus: 'pending' | 'paid' | 'failed';
  stripeSessionId?: string | null;
  experienceId?: string | null;
  draftPayload: StoredOrderDraft;
  createdAt: string;
  paidAt?: string | null;
}

export interface StoredMediaBlob {
  filename: string;
  mimeType: string;
  data: Buffer;
}

export interface StorageRuntimeInfo {
  engine: 'postgresql' | 'sqlite_local';
  isDurableForCloudRun: boolean;
  mediaStoredInDatabase: boolean;
}

export interface RedactedExperienceSummary
  extends Omit<PurchasedExperience, 'accessToken' | 'shareUrlPath' | 'profileKey'> {
  accessToken?: undefined;
  shareUrlPath?: undefined;
}

const SAFE_MEDIA_FILE_REGEX = /^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|wav)$/;
const STRONG_PROFILE_KEY_REGEX = /^[a-zA-Z0-9_-]{24,96}$/;

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  wav: 'audio/wav',
};

export function isValidProfileKey(key: string): boolean {
  return STRONG_PROFILE_KEY_REGEX.test(key.trim());
}

export function hashProfileKey(profileKey: string): string {
  return crypto.createHash('sha256').update(profileKey.trim(), 'utf8').digest('hex');
}

export function generateSecureId(prefix: string, bytes = 4): string {
  return `${prefix}-${crypto.randomBytes(bytes).toString('hex').toUpperCase()}`;
}

export function generateAccessToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function tokensMatch(expected: string, candidate: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(candidate, 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Strips sensitive access tokens and tokenized URLs before returning experience lists.
 * Callers must either present owner X-Profile-Key or explicitly request a share link.
 */
export function redactExperienceForList(exp: PurchasedExperience): RedactedExperienceSummary {
  const { accessToken: _t, shareUrlPath: _s, profileKey: _p, ...safe } = exp;
  return safe;
}

// ============================================================================
// Dual Storage Engine: PostgreSQL (via DATABASE_URL) OR out-of-repo SQLite
// ============================================================================

type SqlParam = string | number | Buffer | Uint8Array | null;

interface DbAdapter {
  engine: 'postgresql' | 'sqlite_local';
  init(): Promise<void>;
  get(sql: string, params?: SqlParam[]): Promise<Record<string, unknown> | undefined>;
  all(sql: string, params?: SqlParam[]): Promise<Record<string, unknown>[]>;
  run(sql: string, params?: SqlParam[]): Promise<void>;
  close(): Promise<void>;
}

function toPgPlaceholders(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

const PG_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS parent_profiles (
    profile_key_hash TEXT PRIMARY KEY,
    child_json TEXT NOT NULL,
    prepaid_credits INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    profile_key_hash TEXT NOT NULL,
    product_id TEXT NOT NULL,
    offer_id TEXT NOT NULL,
    currency TEXT NOT NULL,
    amount_minor INTEGER NOT NULL,
    amount_formatted TEXT NOT NULL,
    payment_provider TEXT NOT NULL,
    payment_status TEXT NOT NULL,
    stripe_session_id TEXT,
    experience_id TEXT,
    draft_payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    paid_at TEXT
  );

  CREATE TABLE IF NOT EXISTS experiences (
    id TEXT PRIMARY KEY,
    access_token TEXT NOT NULL,
    profile_key_hash TEXT NOT NULL,
    order_id TEXT,
    payment_status TEXT NOT NULL,
    currency TEXT NOT NULL,
    amount_formatted TEXT NOT NULL,
    product_id TEXT NOT NULL,
    offer_id TEXT NOT NULL,
    includes_game INTEGER NOT NULL,
    title_ar TEXT NOT NULL,
    learning_goal_ar TEXT NOT NULL,
    is_custom_personalized INTEGER NOT NULL,
    story_source TEXT NOT NULL DEFAULT 'template',
    story_source_note_ar TEXT,
    auto_generate_child_scenes INTEGER NOT NULL DEFAULT 0,
    child_json TEXT NOT NULL,
    story_pages_json TEXT NOT NULL,
    custom_scenarios_json TEXT,
    page_scene_urls_json TEXT NOT NULL,
    page_audio_urls_json TEXT NOT NULL,
    parent_summary_json TEXT NOT NULL,
    completed_story INTEGER NOT NULL DEFAULT 0,
    completed_game INTEGER NOT NULL DEFAULT 0,
    game_score INTEGER,
    game_max_score INTEGER,
    chosen_branch TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS media_blobs (
    filename TEXT PRIMARY KEY,
    mime_type TEXT NOT NULL,
    data BYTEA NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_experiences_profile_hash ON experiences(profile_key_hash, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_orders_stripe_session ON orders(stripe_session_id);
`;

const SQLITE_SCHEMA_SQL = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS parent_profiles (
    profile_key_hash TEXT PRIMARY KEY,
    child_json TEXT NOT NULL,
    prepaid_credits INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    profile_key_hash TEXT NOT NULL,
    product_id TEXT NOT NULL,
    offer_id TEXT NOT NULL,
    currency TEXT NOT NULL,
    amount_minor INTEGER NOT NULL,
    amount_formatted TEXT NOT NULL,
    payment_provider TEXT NOT NULL,
    payment_status TEXT NOT NULL,
    stripe_session_id TEXT,
    experience_id TEXT,
    draft_payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    paid_at TEXT
  );

  CREATE TABLE IF NOT EXISTS experiences (
    id TEXT PRIMARY KEY,
    access_token TEXT NOT NULL,
    profile_key_hash TEXT NOT NULL,
    order_id TEXT,
    payment_status TEXT NOT NULL,
    currency TEXT NOT NULL,
    amount_formatted TEXT NOT NULL,
    product_id TEXT NOT NULL,
    offer_id TEXT NOT NULL,
    includes_game INTEGER NOT NULL,
    title_ar TEXT NOT NULL,
    learning_goal_ar TEXT NOT NULL,
    is_custom_personalized INTEGER NOT NULL,
    story_source TEXT NOT NULL DEFAULT 'template',
    story_source_note_ar TEXT,
    auto_generate_child_scenes INTEGER NOT NULL DEFAULT 0,
    child_json TEXT NOT NULL,
    story_pages_json TEXT NOT NULL,
    custom_scenarios_json TEXT,
    page_scene_urls_json TEXT NOT NULL,
    page_audio_urls_json TEXT NOT NULL,
    parent_summary_json TEXT NOT NULL,
    completed_story INTEGER NOT NULL DEFAULT 0,
    completed_game INTEGER NOT NULL DEFAULT 0,
    game_score INTEGER,
    game_max_score INTEGER,
    chosen_branch TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS media_blobs (
    filename TEXT PRIMARY KEY,
    mime_type TEXT NOT NULL,
    data BLOB NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_experiences_profile_hash ON experiences(profile_key_hash, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_orders_stripe_session ON orders(stripe_session_id);
`;

function createPostgresAdapter(databaseUrl: string): DbAdapter {
  const isLocal =
    databaseUrl.includes('localhost') ||
    databaseUrl.includes('127.0.0.1') ||
    databaseUrl.includes('/cloudsql/');
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  return {
    engine: 'postgresql',
    async init() {
      await pool.query(PG_SCHEMA_SQL);
    },
    async get(sql, params = []) {
      const res = await pool.query(toPgPlaceholders(sql), params);
      return (res.rows[0] as Record<string, unknown> | undefined) ?? undefined;
    },
    async all(sql, params = []) {
      const res = await pool.query(toPgPlaceholders(sql), params);
      return res.rows as Record<string, unknown>[];
    },
    async run(sql, params = []) {
      await pool.query(toPgPlaceholders(sql), params);
    },
    async close() {
      await pool.end();
    },
  };
}

function resolveSqliteDir(): string {
  const configured = (process.env.DATA_DIR ?? '').trim();
  if (configured) {
    return path.resolve(configured);
  }
  // Store dev fallback OUTSIDE the Git repository workspace so *.db-wal files are never tracked in Git
  return path.join(os.tmpdir(), 'hikaya-store-v2');
}

function createSqliteAdapter(): DbAdapter {
  const dataDir = resolveSqliteDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'hikaya.db');
  const db = new DatabaseSync(dbPath);

  return {
    engine: 'sqlite_local',
    async init() {
      db.exec(SQLITE_SCHEMA_SQL);
    },
    async get(sql, params = []) {
      const stmt = db.prepare(sql);
      return stmt.get(...params) as Record<string, unknown> | undefined;
    },
    async all(sql, params = []) {
      const stmt = db.prepare(sql);
      return stmt.all(...params) as Record<string, unknown>[];
    },
    async run(sql, params = []) {
      const stmt = db.prepare(sql);
      stmt.run(...params);
    },
    async close() {
      db.close();
    },
  };
}

let adapterInstance: DbAdapter | null = null;
let initPromise: Promise<DbAdapter> | null = null;

async function getDb(): Promise<DbAdapter> {
  if (adapterInstance && initPromise) {
    return initPromise;
  }
  const pgUrl = (process.env.DATABASE_URL ?? '').trim();
  const adapter = pgUrl ? createPostgresAdapter(pgUrl) : createSqliteAdapter();
  adapterInstance = adapter;
  initPromise = adapter
    .init()
    .then(() => adapter)
    .catch((err) => {
      adapterInstance = null;
      initPromise = null;
      throw err;
    });
  return initPromise;
}

export function getStorageRuntimeInfo(): StorageRuntimeInfo {
  const hasPostgres = Boolean((process.env.DATABASE_URL ?? '').trim());
  const hasExplicitVolume = Boolean((process.env.DATA_DIR ?? '').trim());
  return {
    engine: hasPostgres ? 'postgresql' : 'sqlite_local',
    isDurableForCloudRun: hasPostgres || hasExplicitVolume,
    mediaStoredInDatabase: true,
  };
}

export async function closeDatabase(): Promise<void> {
  if (adapterInstance) {
    const active = adapterInstance;
    adapterInstance = null;
    initPromise = null;
    await active.close();
  }
}

// ============================================================================
// Database-Backed Media Blob Storage (Survives Restarts & Multi-Instance)
// ============================================================================

export async function saveMediaBuffer(
  prefix: string,
  ext: 'png' | 'jpg' | 'webp' | 'wav',
  buffer: Buffer,
): Promise<string> {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'asset';
  const suffix = crypto.randomBytes(6).toString('hex');
  const filename = `${safePrefix}_${suffix}.${ext}`;
  const mimeType = MIME_BY_EXT[ext] ?? 'application/octet-stream';
  const now = new Date().toISOString();

  const db = await getDb();
  await db.run(
    `INSERT INTO media_blobs (filename, mime_type, data, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(filename) DO UPDATE SET mime_type = excluded.mime_type, data = excluded.data`,
    [filename, mimeType, buffer, now],
  );
  return `/api/media/${filename}`;
}

export async function getMediaBlob(filename: string): Promise<StoredMediaBlob | null> {
  if (!SAFE_MEDIA_FILE_REGEX.test(filename)) return null;
  const db = await getDb();
  const row = await db.get(
    'SELECT filename, mime_type, data FROM media_blobs WHERE filename = ?',
    [filename],
  );
  if (!row || !row.data) return null;
  const raw = row.data;
  const data = Buffer.isBuffer(raw)
    ? raw
    : raw instanceof Uint8Array
      ? Buffer.from(raw)
      : Buffer.from(String(raw), 'binary');
  return {
    filename: String(row.filename),
    mimeType: String(row.mime_type),
    data,
  };
}

// ============================================================================
// Parent Profiles (Indexed by SHA-256 hash of Cryptographic Profile Key)
// ============================================================================

export async function getParentProfileByKey(profileKey: string): Promise<StoredParentProfile | null> {
  if (!isValidProfileKey(profileKey)) return null;
  return getParentProfileByHash(hashProfileKey(profileKey));
}

export async function getParentProfileByHash(
  profileKeyHash: string,
): Promise<StoredParentProfile | null> {
  const db = await getDb();
  const row = await db.get(
    'SELECT profile_key_hash, child_json, prepaid_credits, updated_at FROM parent_profiles WHERE profile_key_hash = ?',
    [profileKeyHash],
  );
  if (!row) return null;
  return {
    profileKeyHash: String(row.profile_key_hash),
    child: JSON.parse(String(row.child_json)) as ChildProfile,
    prepaidCredits: Number(row.prepaid_credits) || 0,
    updatedAt: String(row.updated_at),
  };
}

export async function upsertParentProfileByHash(
  profileKeyHash: string,
  child: ChildProfile,
  setCredits?: number,
): Promise<StoredParentProfile> {
  const existing = await getParentProfileByHash(profileKeyHash);
  const nextCredits =
    typeof setCredits === 'number'
      ? Math.max(0, Math.floor(setCredits))
      : existing?.prepaidCredits ?? 0;
  const now = new Date().toISOString();
  const db = await getDb();
  await db.run(
    `INSERT INTO parent_profiles (profile_key_hash, child_json, prepaid_credits, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(profile_key_hash) DO UPDATE SET
       child_json = excluded.child_json,
       prepaid_credits = excluded.prepaid_credits,
       updated_at = excluded.updated_at`,
    [profileKeyHash, JSON.stringify(child), nextCredits, now],
  );
  return {
    profileKeyHash,
    child,
    prepaidCredits: nextCredits,
    updatedAt: now,
  };
}

// ============================================================================
// Orders
// ============================================================================

export async function createOrderRecord(order: StoredOrder): Promise<void> {
  const db = await getDb();
  await db.run(
    `INSERT INTO orders (
      id, profile_key_hash, product_id, offer_id, currency, amount_minor, amount_formatted,
      payment_provider, payment_status, stripe_session_id, experience_id, draft_payload_json,
      created_at, paid_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      order.id,
      order.profileKeyHash,
      order.productId,
      order.offerId,
      order.currency,
      order.amountMinor,
      order.amountFormatted,
      order.paymentProvider,
      order.paymentStatus,
      order.stripeSessionId ?? null,
      order.experienceId ?? null,
      JSON.stringify(order.draftPayload),
      order.createdAt,
      order.paidAt ?? null,
    ],
  );
}

export async function updateOrderStripeSession(
  orderId: string,
  stripeSessionId: string,
): Promise<void> {
  const db = await getDb();
  await db.run('UPDATE orders SET stripe_session_id = ? WHERE id = ?', [stripeSessionId, orderId]);
}

export async function markOrderFulfilled(orderId: string, experienceId: string): Promise<void> {
  const now = new Date().toISOString();
  const db = await getDb();
  await db.run(
    "UPDATE orders SET payment_status = 'paid', experience_id = ?, paid_at = ? WHERE id = ?",
    [experienceId, now, orderId],
  );
}

function hydrateOrderRow(row: Record<string, unknown>): StoredOrder {
  return {
    id: String(row.id),
    profileKeyHash: String(row.profile_key_hash),
    productId: String(row.product_id) as ProductTemplateId,
    offerId: String(row.offer_id) as OfferTierId,
    currency: String(row.currency) as MarketCurrencyId,
    amountMinor: Number(row.amount_minor),
    amountFormatted: String(row.amount_formatted),
    paymentProvider: String(row.payment_provider) as StoredOrder['paymentProvider'],
    paymentStatus: String(row.payment_status) as StoredOrder['paymentStatus'],
    stripeSessionId: row.stripe_session_id ? String(row.stripe_session_id) : null,
    experienceId: row.experience_id ? String(row.experience_id) : null,
    draftPayload: JSON.parse(String(row.draft_payload_json)) as StoredOrderDraft,
    createdAt: String(row.created_at),
    paidAt: row.paid_at ? String(row.paid_at) : null,
  };
}

export async function getOrderByStripeSession(
  stripeSessionId: string,
): Promise<StoredOrder | null> {
  const db = await getDb();
  const row = await db.get('SELECT * FROM orders WHERE stripe_session_id = ?', [stripeSessionId]);
  return row ? hydrateOrderRow(row) : null;
}

export async function getOrderById(orderId: string): Promise<StoredOrder | null> {
  const db = await getDb();
  const row = await db.get('SELECT * FROM orders WHERE id = ?', [orderId]);
  return row ? hydrateOrderRow(row) : null;
}

// ============================================================================
// Experiences (Tokenized Cross-Device Links + Owner Profile Authorization)
// ============================================================================

function hydrateExperienceRow(row: Record<string, unknown>): PurchasedExperience {
  const id = String(row.id);
  const accessToken = String(row.access_token);
  const rawSource = String(row.story_source ?? 'template');
  const storySource: StorySource =
    rawSource === 'ai' ||
    rawSource === 'fallback_timeout' ||
    rawSource === 'fallback_error' ||
    rawSource === 'template'
      ? rawSource
      : 'template';

  return {
    id,
    accessToken,
    profileKey: String(row.profile_key_hash),
    orderId: row.order_id ? String(row.order_id) : undefined,
    paymentStatus: String(row.payment_status) as PaymentStatus,
    currency: String(row.currency) as MarketCurrencyId,
    amountFormatted: String(row.amount_formatted),
    productId: String(row.product_id) as ProductTemplateId,
    offerId: String(row.offer_id) as OfferTierId,
    includesGame: Number(row.includes_game) === 1,
    titleAr: String(row.title_ar),
    learningGoalAr: String(row.learning_goal_ar),
    isCustomPersonalized: Number(row.is_custom_personalized) === 1,
    storySource,
    storySourceNoteAr: row.story_source_note_ar ? String(row.story_source_note_ar) : undefined,
    autoGenerateChildScenes: Number(row.auto_generate_child_scenes) === 1,
    child: JSON.parse(String(row.child_json)) as ChildProfile,
    storyPages: JSON.parse(String(row.story_pages_json)) as PersonalizedStoryPage[],
    customScenarios: row.custom_scenarios_json
      ? (JSON.parse(String(row.custom_scenarios_json)) as CustomGameScenario[])
      : undefined,
    pageSceneUrls: JSON.parse(String(row.page_scene_urls_json)) as Record<string, string>,
    pageAudioUrls: JSON.parse(String(row.page_audio_urls_json)) as Record<string, string>,
    parentSummary: JSON.parse(String(row.parent_summary_json)) as ParentSummaryPayload,
    completedStory: Number(row.completed_story) === 1,
    completedGame: Number(row.completed_game) === 1,
    gameScore:
      row.game_score === null || row.game_score === undefined ? undefined : Number(row.game_score),
    gameMaxScore:
      row.game_max_score === null || row.game_max_score === undefined
        ? undefined
        : Number(row.game_max_score),
    chosenStoryBranch:
      row.chosen_branch === 'a' || row.chosen_branch === 'b' ? row.chosen_branch : undefined,
    createdAt: String(row.created_at),
    shareUrlPath: `/?page=story-product&exp=${encodeURIComponent(id)}&token=${encodeURIComponent(accessToken)}`,
  };
}

export async function saveExperienceRecord(
  exp: PurchasedExperience,
  profileKeyHash: string,
): Promise<PurchasedExperience> {
  const now = new Date().toISOString();
  const db = await getDb();
  await db.run(
    `INSERT INTO experiences (
      id, access_token, profile_key_hash, order_id, payment_status, currency, amount_formatted,
      product_id, offer_id, includes_game, title_ar, learning_goal_ar, is_custom_personalized,
      story_source, story_source_note_ar, auto_generate_child_scenes,
      child_json, story_pages_json, custom_scenarios_json, page_scene_urls_json,
      page_audio_urls_json, parent_summary_json, completed_story, completed_game,
      game_score, game_max_score, chosen_branch, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      exp.id,
      exp.accessToken,
      profileKeyHash,
      exp.orderId ?? null,
      exp.paymentStatus,
      exp.currency,
      exp.amountFormatted,
      exp.productId,
      exp.offerId,
      exp.includesGame ? 1 : 0,
      exp.titleAr,
      exp.learningGoalAr,
      exp.isCustomPersonalized ? 1 : 0,
      exp.storySource ?? 'template',
      exp.storySourceNoteAr ?? null,
      exp.autoGenerateChildScenes ? 1 : 0,
      JSON.stringify(exp.child),
      JSON.stringify(exp.storyPages),
      exp.customScenarios ? JSON.stringify(exp.customScenarios) : null,
      JSON.stringify(exp.pageSceneUrls ?? {}),
      JSON.stringify(exp.pageAudioUrls ?? {}),
      JSON.stringify(exp.parentSummary),
      exp.completedStory ? 1 : 0,
      exp.completedGame ? 1 : 0,
      typeof exp.gameScore === 'number' ? exp.gameScore : null,
      typeof exp.gameMaxScore === 'number' ? exp.gameMaxScore : null,
      exp.chosenStoryBranch ?? null,
      exp.createdAt,
      now,
    ],
  );
  return exp;
}

export async function getExperienceByIdRaw(id: string): Promise<PurchasedExperience | null> {
  const db = await getDb();
  const row = await db.get('SELECT * FROM experiences WHERE id = ?', [id]);
  return row ? hydrateExperienceRow(row) : null;
}

export interface ExperienceAuthCredentials {
  token?: string;
  profileKey?: string;
}

/**
 * Authorizes experience access via EITHER:
 * 1) Timing-safe permanent share token (?token=... or body.token), OR
 * 2) Cryptographic owner X-Profile-Key header whose SHA-256 matches profile_key_hash.
 */
export async function getExperienceAuthorized(
  id: string,
  creds: ExperienceAuthCredentials,
): Promise<PurchasedExperience | null> {
  const exp = await getExperienceByIdRaw(id);
  if (!exp) return null;

  const candidateToken = (creds.token ?? '').trim();
  if (candidateToken && tokensMatch(exp.accessToken, candidateToken)) {
    return exp;
  }

  const candidateProfileKey = (creds.profileKey ?? '').trim();
  if (
    candidateProfileKey &&
    isValidProfileKey(candidateProfileKey) &&
    exp.profileKey &&
    tokensMatch(exp.profileKey, hashProfileKey(candidateProfileKey))
  ) {
    return exp;
  }

  return null;
}

export async function listRedactedExperiencesByProfileHash(
  profileKeyHash: string,
): Promise<RedactedExperienceSummary[]> {
  const db = await getDb();
  const rows = await db.all(
    'SELECT * FROM experiences WHERE profile_key_hash = ? ORDER BY created_at DESC LIMIT 30',
    [profileKeyHash],
  );
  return rows.map((row) => redactExperienceForList(hydrateExperienceRow(row)));
}

export async function updateExperienceProgress(
  id: string,
  creds: ExperienceAuthCredentials,
  patch: {
    completedStory?: boolean;
    completedGame?: boolean;
    gameScore?: number;
    gameMaxScore?: number;
    chosenStoryBranch?: 'a' | 'b';
  },
): Promise<PurchasedExperience | null> {
  const existing = await getExperienceAuthorized(id, creds);
  if (!existing) return null;
  const now = new Date().toISOString();
  const nextCompletedStory =
    typeof patch.completedStory === 'boolean' ? patch.completedStory : existing.completedStory;
  const nextCompletedGame =
    typeof patch.completedGame === 'boolean' ? patch.completedGame : existing.completedGame;
  const nextGameScore =
    typeof patch.gameScore === 'number' ? patch.gameScore : existing.gameScore ?? null;
  const nextGameMax =
    typeof patch.gameMaxScore === 'number' ? patch.gameMaxScore : existing.gameMaxScore ?? null;
  const nextBranch = patch.chosenStoryBranch ?? existing.chosenStoryBranch ?? null;

  const db = await getDb();
  await db.run(
    `UPDATE experiences
     SET completed_story = ?, completed_game = ?, game_score = ?, game_max_score = ?,
         chosen_branch = ?, updated_at = ?
     WHERE id = ?`,
    [
      nextCompletedStory ? 1 : 0,
      nextCompletedGame ? 1 : 0,
      nextGameScore,
      nextGameMax,
      nextBranch,
      now,
      id,
    ],
  );
  return getExperienceByIdRaw(id);
}

export async function updateExperienceAssets(
  id: string,
  creds: ExperienceAuthCredentials,
  patch: {
    pageSceneUrls?: Record<string, string>;
    pageAudioUrls?: Record<string, string>;
    includesGame?: boolean;
    offerId?: OfferTierId;
  },
): Promise<PurchasedExperience | null> {
  const existing = await getExperienceAuthorized(id, creds);
  if (!existing) return null;
  const now = new Date().toISOString();
  const nextScenes = patch.pageSceneUrls
    ? { ...existing.pageSceneUrls, ...patch.pageSceneUrls }
    : existing.pageSceneUrls;
  const nextAudio = patch.pageAudioUrls
    ? { ...existing.pageAudioUrls, ...patch.pageAudioUrls }
    : existing.pageAudioUrls;
  const nextIncludesGame =
    typeof patch.includesGame === 'boolean' ? patch.includesGame : existing.includesGame;
  const nextOfferId = patch.offerId ?? existing.offerId;

  const db = await getDb();
  await db.run(
    `UPDATE experiences
     SET page_scene_urls_json = ?, page_audio_urls_json = ?, includes_game = ?, offer_id = ?, updated_at = ?
     WHERE id = ?`,
    [
      JSON.stringify(nextScenes),
      JSON.stringify(nextAudio),
      nextIncludesGame ? 1 : 0,
      nextOfferId,
      now,
      id,
    ],
  );
  return getExperienceByIdRaw(id);
}

export async function replaceExperienceStoryContent(
  id: string,
  creds: ExperienceAuthCredentials,
  patch: {
    titleAr: string;
    storyPages: readonly PersonalizedStoryPage[];
    customScenarios?: readonly CustomGameScenario[];
    parentSummary: ParentSummaryPayload;
    storySource: StorySource;
    storySourceNoteAr?: string | null;
  },
): Promise<PurchasedExperience | null> {
  const existing = await getExperienceAuthorized(id, creds);
  if (!existing) return null;
  const now = new Date().toISOString();
  const db = await getDb();
  await db.run(
    `UPDATE experiences
     SET title_ar = ?, story_pages_json = ?, custom_scenarios_json = ?, parent_summary_json = ?,
         story_source = ?, story_source_note_ar = ?, page_audio_urls_json = '{}', updated_at = ?
     WHERE id = ?`,
    [
      patch.titleAr,
      JSON.stringify(patch.storyPages),
      patch.customScenarios ? JSON.stringify(patch.customScenarios) : null,
      JSON.stringify(patch.parentSummary),
      patch.storySource,
      patch.storySourceNoteAr ?? null,
      now,
      id,
    ],
  );
  return getExperienceByIdRaw(id);
}
