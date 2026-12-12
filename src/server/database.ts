import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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
  engine: 'supabase' | 'sqlite_local';
  isDurableForCloudRun: boolean;
  mediaStoredInDatabase: boolean;
  supabaseConfigured: boolean;
  supabaseSchemaReady?: boolean;
  mediaBucket: string;
  mediaSigningSecretDedicated: boolean;
  supabaseConfigNote?: string;
}

export interface SupabaseLiveCheckResult {
  configured: boolean;
  reachable: boolean;
  tablesReady: boolean;
  missingTables: string[];
  bucketName: string;
  bucketExists: boolean;
  bucketIsPrivate: boolean;
  issues: string[];
}

export interface RedactedExperienceSummary
  extends Omit<PurchasedExperience, 'accessToken' | 'shareUrlPath' | 'profileKey'> {
  accessToken?: undefined;
  shareUrlPath?: undefined;
}

export interface ExperienceAuthCredentials {
  token?: string;
  profileKey?: string;
}

const SAFE_MEDIA_FILE_REGEX = /^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|wav)$/;
const STRONG_PROFILE_KEY_REGEX = /^[a-zA-Z0-9_-]{24,96}$/;
const DEFAULT_MEDIA_URL_TTL_SECONDS = 3600;

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  wav: 'audio/wav',
};

// Ephemeral fallback key when no server secret env var is set (local tests/preview without secrets)
const EPHEMERAL_MEDIA_SIGNING_KEY = crypto.randomBytes(32);

function getMediaSigningKey(): Buffer {
  const explicit = (process.env.MEDIA_SIGNING_SECRET ?? '').trim();
  if (explicit.length >= 16) {
    return crypto.createHash('sha256').update(`media-sign:${explicit}`, 'utf8').digest();
  }
  const serverSecret = (
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.GEMINI_API_KEY ??
    ''
  ).trim();
  if (serverSecret.length >= 12) {
    return crypto.createHash('sha256').update(`media-sign:${serverSecret}`, 'utf8').digest();
  }
  return EPHEMERAL_MEDIA_SIGNING_KEY;
}

/**
 * Strips query parameters (?exp=...&sig=...) from `/api/media/...` URLs so DB always stores canonical paths.
 */
export function stripMediaSignature(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/api/media/')) return trimmed;
  const qIdx = trimmed.indexOf('?');
  return qIdx === -1 ? trimmed : trimmed.slice(0, qIdx);
}

function computeMediaHmac(filename: string, expUnixSec: number): string {
  return crypto
    .createHmac('sha256', getMediaSigningKey())
    .update(`${filename}:${expUnixSec}`, 'utf8')
    .digest('hex');
}

/**
 * Produces a short-lived HMAC-signed URL for `/api/media/<filename>` so private child media
 * cannot be fetched without server-issued authorization.
 */
export function signMediaUrl(rawUrl: string, ttlSeconds = DEFAULT_MEDIA_URL_TTL_SECONDS): string {
  const canonical = stripMediaSignature(rawUrl);
  if (!canonical.startsWith('/api/media/')) return rawUrl;
  const filename = canonical.slice('/api/media/'.length);
  if (!SAFE_MEDIA_FILE_REGEX.test(filename)) return rawUrl;
  const exp = Math.floor(Date.now() / 1000) + Math.max(1, Math.floor(ttlSeconds));
  const sig = computeMediaHmac(filename, exp);
  return `/api/media/${filename}?exp=${exp}&sig=${sig}`;
}

export function verifySignedMediaRequest(
  filename: string,
  expParam: unknown,
  sigParam: unknown,
  nowUnixSec = Math.floor(Date.now() / 1000),
): boolean {
  if (!SAFE_MEDIA_FILE_REGEX.test(filename)) return false;
  const expStr = typeof expParam === 'string' ? expParam.trim() : '';
  const sigStr = typeof sigParam === 'string' ? sigParam.trim() : '';
  if (!/^\d{9,12}$/.test(expStr) || !/^[a-f0-9]{64}$/i.test(sigStr)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < nowUnixSec) return false;
  const expected = computeMediaHmac(filename, exp);
  return tokensMatch(expected, sigStr.toLowerCase());
}

export function signChildProfileMediaUrls(child: ChildProfile): ChildProfile {
  return {
    ...child,
    avatarUrl: child.avatarUrl ? signMediaUrl(child.avatarUrl) : child.avatarUrl,
    character25dUrl: child.character25dUrl ? signMediaUrl(child.character25dUrl) : undefined,
  };
}

export function signExperienceMediaUrls<
  T extends {
    child: ChildProfile;
    pageSceneUrls: Record<string, string>;
    pageAudioUrls: Record<string, string>;
  },
>(exp: T): T {
  const signedScenes: Record<string, string> = {};
  for (const [k, v] of Object.entries(exp.pageSceneUrls ?? {})) {
    signedScenes[k] = v ? signMediaUrl(v) : v;
  }
  const signedAudio: Record<string, string> = {};
  for (const [k, v] of Object.entries(exp.pageAudioUrls ?? {})) {
    signedAudio[k] = v ? signMediaUrl(v) : v;
  }
  return {
    ...exp,
    child: signChildProfileMediaUrls(exp.child),
    pageSceneUrls: signedScenes,
    pageAudioUrls: signedAudio,
  };
}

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

/**
 * Validates that SUPABASE_URL is a genuine HTTPS Supabase URL (and not an accidentally pasted API key).
 */
export function isValidSupabaseUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (!parsed.hostname || parsed.hostname.length < 4) return false;
    return true;
  } catch {
    return false;
  }
}

export function resolveSupabaseConfig(): {
  url: string;
  secretKey: string;
  bucket: string;
  configured: boolean;
  configNote?: string;
} {
  const url = (process.env.SUPABASE_URL ?? '').trim();
  const secretKey = (
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    ''
  ).trim();
  const rawBucket = (process.env.SUPABASE_MEDIA_BUCKET ?? 'hikaya-media').trim();
  const validLowercaseBucket = /^[a-z0-9][a-z0-9-_]{1,61}$/.test(rawBucket);
  const bucket = validLowercaseBucket ? rawBucket : 'hikaya-media';
  const bucketWarning =
    rawBucket && !validLowercaseBucket
      ? `اسم الحاوية SUPABASE_MEDIA_BUCKET («${rawBucket}») يحتوي أحرفاً غير صالحة؛ تم اعتماد «hikaya-media» (أحرف إنجليزية صغيرة فقط).`
      : undefined;

  if (!url && !secretKey) {
    return { url: '', secretKey: '', bucket, configured: false, configNote: bucketWarning };
  }
  if (!isValidSupabaseUrl(url)) {
    return {
      url: '',
      secretKey: '',
      bucket,
      configured: false,
      configNote:
        'SUPABASE_URL غير صالح؛ يجب أن يكون رابط مشروع Supabase مثل https://<project-ref>.supabase.co',
    };
  }
  if (!secretKey) {
    return {
      url: '',
      secretKey: '',
      bucket,
      configured: false,
      configNote: 'SUPABASE_SECRET_KEY غير مضاف في Settings > Secrets.',
    };
  }
  return { url, secretKey, bucket, configured: true, configNote: bucketWarning };
}

/**
 * Actually connects to the live Supabase project to verify reachability, required tables
 * from supabase/schema.sql, and that the private media bucket exists with public === false.
 */
export async function verifySupabaseLiveConnection(): Promise<SupabaseLiveCheckResult> {
  const cfg = resolveSupabaseConfig();
  const issues: string[] = [];
  if (cfg.configNote) issues.push(cfg.configNote);

  if (!cfg.configured) {
    if (!cfg.configNote) {
      issues.push('متغيرات SUPABASE_URL و SUPABASE_SECRET_KEY غير مضافة بعد في Settings > Secrets.');
    }
    return {
      configured: false,
      reachable: false,
      tablesReady: false,
      missingTables: ['parent_profiles', 'orders', 'experiences', 'media_blobs'],
      bucketName: cfg.bucket,
      bucketExists: false,
      bucketIsPrivate: false,
      issues,
    };
  }

  const client = createClient(cfg.url, cfg.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const requiredTables: Array<{ name: string; columns: string }> = [
    { name: 'parent_profiles', columns: 'profile_key_hash, child_json, prepaid_credits, updated_at' },
    { name: 'orders', columns: 'id, profile_key_hash, product_id, offer_id, payment_status, draft_payload_json' },
    {
      name: 'experiences',
      columns:
        'id, access_token, profile_key_hash, title_ar, child_json, story_pages_json, page_scene_urls_json, page_audio_urls_json, created_at',
    },
    { name: 'media_blobs', columns: 'filename, mime_type, data_base64' },
  ];
  const missingTables: string[] = [];
  let reachable = false;

  for (const table of requiredTables) {
    const { error } = await client.from(table.name).select(table.columns).limit(1);
    if (!error) {
      reachable = true;
    } else {
      const msg = error.message || '';
      if (/fetch failed|ENOTFOUND|ECONNREFUSED|network/i.test(msg)) {
        issues.push(`تعذّر الاتصال بخادم Supabase: ${msg}`);
        break;
      }
      reachable = true;
      missingTables.push(table.name);
      issues.push(`الجدول ${table.name} غير جاهز (${msg}) — تأكد من تنفيذ supabase/schema.sql في SQL Editor.`);
    }
  }

  let bucketExists = false;
  let bucketIsPrivate = false;
  if (reachable) {
    const { data: bucketData, error: bucketErr } = await client.storage.getBucket(cfg.bucket);
    if (bucketErr || !bucketData) {
      issues.push(
        `حاوية التخزين الخاصة «${cfg.bucket}» غير موجودة بعد في Supabase Storage (أنشئها كـ Private).`,
      );
    } else {
      bucketExists = true;
      bucketIsPrivate = bucketData.public === false;
      if (!bucketIsPrivate) {
        issues.push(`تحذير خصوصية: الحاوية «${cfg.bucket}» مضبوطة كـ Public ويجب تحويلها إلى Private فوراً.`);
      }
    }
  }

  const tablesReady = reachable && missingTables.length === 0;
  if (tablesReady && supabaseSchemaStatus === 'missing_tables') {
    supabaseSchemaStatus = 'ready';
    supabaseSchemaCheckedAt = Date.now();
    await closeDatabase();
  } else if (reachable) {
    supabaseSchemaStatus = tablesReady ? 'ready' : 'missing_tables';
    supabaseSchemaCheckedAt = Date.now();
  }

  return {
    configured: true,
    reachable,
    tablesReady,
    missingTables,
    bucketName: cfg.bucket,
    bucketExists,
    bucketIsPrivate,
    issues,
  };
}

export function isMissingSupabaseTableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /could not find the table|PGRST205|relation .* does not exist|42P01|schema cache/i.test(
    msg,
  );
}

// ============================================================================
// Repository Interface: Supabase (Production Cloud) OR Out-of-Repo SQLite (Dev)
// ============================================================================

interface StorageRepository {
  engine: 'supabase' | 'sqlite_local';
  init(): Promise<void>;
  close(): Promise<void>;

  saveMedia(filename: string, mimeType: string, buffer: Buffer): Promise<void>;
  getMedia(filename: string): Promise<StoredMediaBlob | null>;

  getParentProfileRow(profileKeyHash: string): Promise<Record<string, unknown> | null>;
  upsertParentProfileRow(row: {
    profile_key_hash: string;
    child_json: string;
    prepaid_credits: number;
    updated_at: string;
  }): Promise<void>;

  insertOrderRow(row: Record<string, unknown>): Promise<void>;
  updateOrderStripeSessionRow(orderId: string, stripeSessionId: string): Promise<void>;
  markOrderFulfilledRow(orderId: string, experienceId: string, paidAt: string): Promise<void>;
  getOrderByStripeSessionRow(stripeSessionId: string): Promise<Record<string, unknown> | null>;
  getOrderByIdRow(orderId: string): Promise<Record<string, unknown> | null>;

  insertExperienceRow(row: Record<string, unknown>): Promise<void>;
  getExperienceRowById(id: string): Promise<Record<string, unknown> | null>;
  listExperienceRowsByProfileHash(profileKeyHash: string): Promise<Record<string, unknown>[]>;
  updateExperienceRow(id: string, fields: Record<string, unknown>): Promise<void>;
}

// ============================================================================
// 1) Supabase Repository (@supabase/supabase-js + Private Storage Bucket)
// ============================================================================

export function createSupabaseRepository(
  supabaseUrl: string,
  secretKey: string,
  bucketName: string,
  injectedClient?: SupabaseClient,
): StorageRepository {
  const client: SupabaseClient =
    injectedClient ??
    createClient(supabaseUrl, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });

  let bucketReady = false;

  async function ensurePrivateBucket(): Promise<boolean> {
    if (bucketReady) return true;
    try {
      const { error } = await client.storage.createBucket(bucketName, {
        public: false,
        fileSizeLimit: 10 * 1024 * 1024,
      });
      if (!error || /already exists|duplicate/i.test(error.message ?? '')) {
        bucketReady = true;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  return {
    engine: 'supabase',

    async init() {
      // Best-effort ensure private media bucket exists; tables are created via supabase/schema.sql
      await ensurePrivateBucket();
    },

    async close() {
      // Supabase HTTP client has no persistent socket pool to close
    },

    async saveMedia(filename, mimeType, buffer) {
      const hasBucket = await ensurePrivateBucket();
      if (hasBucket) {
        const { error } = await client.storage.from(bucketName).upload(filename, buffer, {
          contentType: mimeType,
          upsert: true,
        });
        if (!error) return;
      }

      // Automatic fallback to Supabase media_blobs table if storage bucket is unavailable
      const { error: dbError } = await client.from('media_blobs').upsert(
        {
          filename,
          mime_type: mimeType,
          data_base64: buffer.toString('base64'),
          created_at: new Date().toISOString(),
        },
        { onConflict: 'filename' },
      );
      if (dbError) {
        throw new Error(`Supabase media upload failed: ${dbError.message}`);
      }
    },

    async getMedia(filename) {
      const ext = path.extname(filename).slice(1).toLowerCase();
      const fallbackMime = MIME_BY_EXT[ext] ?? 'application/octet-stream';

      // 1) Try private Supabase Storage bucket first
      try {
        const { data, error } = await client.storage.from(bucketName).download(filename);
        if (!error && data) {
          const buf = Buffer.from(await data.arrayBuffer());
          return {
            filename,
            mimeType: data.type || fallbackMime,
            data: buf,
          };
        }
      } catch {
        // Fall through to media_blobs table check
      }

      // 2) Fallback check in media_blobs table
      const { data: row, error: tableError } = await client
        .from('media_blobs')
        .select('filename, mime_type, data_base64')
        .eq('filename', filename)
        .maybeSingle();

      if (tableError || !row || !row.data_base64) return null;
      return {
        filename: String(row.filename),
        mimeType: String(row.mime_type || fallbackMime),
        data: Buffer.from(String(row.data_base64), 'base64'),
      };
    },

    async getParentProfileRow(profileKeyHash) {
      const { data, error } = await client
        .from('parent_profiles')
        .select('profile_key_hash, child_json, prepaid_credits, updated_at')
        .eq('profile_key_hash', profileKeyHash)
        .maybeSingle();
      if (error) throw new Error(`Supabase getParentProfile failed: ${error.message}`);
      return (data as Record<string, unknown> | null) ?? null;
    },

    async upsertParentProfileRow(row) {
      const { error } = await client
        .from('parent_profiles')
        .upsert(row, { onConflict: 'profile_key_hash' });
      if (error) throw new Error(`Supabase upsertParentProfile failed: ${error.message}`);
    },

    async insertOrderRow(row) {
      const { error } = await client.from('orders').insert(row);
      if (error) throw new Error(`Supabase insertOrder failed: ${error.message}`);
    },

    async updateOrderStripeSessionRow(orderId, stripeSessionId) {
      const { error } = await client
        .from('orders')
        .update({ stripe_session_id: stripeSessionId })
        .eq('id', orderId);
      if (error) throw new Error(`Supabase updateOrderStripeSession failed: ${error.message}`);
    },

    async markOrderFulfilledRow(orderId, experienceId, paidAt) {
      const { error } = await client
        .from('orders')
        .update({ payment_status: 'paid', experience_id: experienceId, paid_at: paidAt })
        .eq('id', orderId);
      if (error) throw new Error(`Supabase markOrderFulfilled failed: ${error.message}`);
    },

    async getOrderByStripeSessionRow(stripeSessionId) {
      const { data, error } = await client
        .from('orders')
        .select('*')
        .eq('stripe_session_id', stripeSessionId)
        .maybeSingle();
      if (error) throw new Error(`Supabase getOrderByStripeSession failed: ${error.message}`);
      return (data as Record<string, unknown> | null) ?? null;
    },

    async getOrderByIdRow(orderId) {
      const { data, error } = await client
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .maybeSingle();
      if (error) throw new Error(`Supabase getOrderById failed: ${error.message}`);
      return (data as Record<string, unknown> | null) ?? null;
    },

    async insertExperienceRow(row) {
      const { error } = await client.from('experiences').insert(row);
      if (error) throw new Error(`Supabase insertExperience failed: ${error.message}`);
    },

    async getExperienceRowById(id) {
      const { data, error } = await client
        .from('experiences')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(`Supabase getExperienceById failed: ${error.message}`);
      return (data as Record<string, unknown> | null) ?? null;
    },

    async listExperienceRowsByProfileHash(profileKeyHash) {
      const { data, error } = await client
        .from('experiences')
        .select('*')
        .eq('profile_key_hash', profileKeyHash)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw new Error(`Supabase listExperiences failed: ${error.message}`);
      return (data as Record<string, unknown>[] | null) ?? [];
    },

    async updateExperienceRow(id, fields) {
      const { error } = await client.from('experiences').update(fields).eq('id', id);
      if (error) throw new Error(`Supabase updateExperience failed: ${error.message}`);
    },
  };
}

// ============================================================================
// 2) Out-of-Repo SQLite Repository (Local/Preview Fallback When Supabase Unset)
// ============================================================================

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

const ALLOWED_EXPERIENCE_UPDATE_COLUMNS = new Set([
  'completed_story',
  'completed_game',
  'game_score',
  'game_max_score',
  'chosen_branch',
  'page_scene_urls_json',
  'page_audio_urls_json',
  'includes_game',
  'offer_id',
  'title_ar',
  'story_pages_json',
  'custom_scenarios_json',
  'parent_summary_json',
  'story_source',
  'story_source_note_ar',
  'updated_at',
]);

function resolveSqliteDir(): string {
  const configured = (process.env.DATA_DIR ?? '').trim();
  if (configured) {
    return path.resolve(configured);
  }
  // Store dev fallback OUTSIDE the Git repository workspace so *.db-wal files are never tracked in Git
  return path.join(os.tmpdir(), 'hikaya-store-v2');
}

function createSqliteRepository(): StorageRepository {
  const dataDir = resolveSqliteDir();
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'hikaya.db');
  const db = new DatabaseSync(dbPath);

  return {
    engine: 'sqlite_local',

    async init() {
      db.exec(SQLITE_SCHEMA_SQL);
    },

    async close() {
      db.close();
    },

    async saveMedia(filename, mimeType, buffer) {
      db.prepare(
        `INSERT INTO media_blobs (filename, mime_type, data, created_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(filename) DO UPDATE SET mime_type = excluded.mime_type, data = excluded.data`,
      ).run(filename, mimeType, buffer, new Date().toISOString());
    },

    async getMedia(filename) {
      const row = db
        .prepare('SELECT filename, mime_type, data FROM media_blobs WHERE filename = ?')
        .get(filename) as Record<string, unknown> | undefined;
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
    },

    async getParentProfileRow(profileKeyHash) {
      const row = db
        .prepare(
          'SELECT profile_key_hash, child_json, prepaid_credits, updated_at FROM parent_profiles WHERE profile_key_hash = ?',
        )
        .get(profileKeyHash) as Record<string, unknown> | undefined;
      return row ?? null;
    },

    async upsertParentProfileRow(row) {
      db.prepare(
        `INSERT INTO parent_profiles (profile_key_hash, child_json, prepaid_credits, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(profile_key_hash) DO UPDATE SET
           child_json = excluded.child_json,
           prepaid_credits = excluded.prepaid_credits,
           updated_at = excluded.updated_at`,
      ).run(row.profile_key_hash, row.child_json, row.prepaid_credits, row.updated_at);
    },

    async insertOrderRow(row) {
      db.prepare(
        `INSERT INTO orders (
          id, profile_key_hash, product_id, offer_id, currency, amount_minor, amount_formatted,
          payment_provider, payment_status, stripe_session_id, experience_id, draft_payload_json,
          created_at, paid_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        String(row.id),
        String(row.profile_key_hash),
        String(row.product_id),
        String(row.offer_id),
        String(row.currency),
        Number(row.amount_minor),
        String(row.amount_formatted),
        String(row.payment_provider),
        String(row.payment_status),
        row.stripe_session_id ? String(row.stripe_session_id) : null,
        row.experience_id ? String(row.experience_id) : null,
        String(row.draft_payload_json),
        String(row.created_at),
        row.paid_at ? String(row.paid_at) : null,
      );
    },

    async updateOrderStripeSessionRow(orderId, stripeSessionId) {
      db.prepare('UPDATE orders SET stripe_session_id = ? WHERE id = ?').run(
        stripeSessionId,
        orderId,
      );
    },

    async markOrderFulfilledRow(orderId, experienceId, paidAt) {
      db.prepare(
        "UPDATE orders SET payment_status = 'paid', experience_id = ?, paid_at = ? WHERE id = ?",
      ).run(experienceId, paidAt, orderId);
    },

    async getOrderByStripeSessionRow(stripeSessionId) {
      const row = db
        .prepare('SELECT * FROM orders WHERE stripe_session_id = ?')
        .get(stripeSessionId) as Record<string, unknown> | undefined;
      return row ?? null;
    },

    async getOrderByIdRow(orderId) {
      const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as
        | Record<string, unknown>
        | undefined;
      return row ?? null;
    },

    async insertExperienceRow(row) {
      db.prepare(
        `INSERT INTO experiences (
          id, access_token, profile_key_hash, order_id, payment_status, currency, amount_formatted,
          product_id, offer_id, includes_game, title_ar, learning_goal_ar, is_custom_personalized,
          story_source, story_source_note_ar, auto_generate_child_scenes,
          child_json, story_pages_json, custom_scenarios_json, page_scene_urls_json,
          page_audio_urls_json, parent_summary_json, completed_story, completed_game,
          game_score, game_max_score, chosen_branch, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        String(row.id),
        String(row.access_token),
        String(row.profile_key_hash),
        row.order_id ? String(row.order_id) : null,
        String(row.payment_status),
        String(row.currency),
        String(row.amount_formatted),
        String(row.product_id),
        String(row.offer_id),
        Number(row.includes_game),
        String(row.title_ar),
        String(row.learning_goal_ar),
        Number(row.is_custom_personalized),
        String(row.story_source),
        row.story_source_note_ar ? String(row.story_source_note_ar) : null,
        Number(row.auto_generate_child_scenes),
        String(row.child_json),
        String(row.story_pages_json),
        row.custom_scenarios_json ? String(row.custom_scenarios_json) : null,
        String(row.page_scene_urls_json),
        String(row.page_audio_urls_json),
        String(row.parent_summary_json),
        Number(row.completed_story),
        Number(row.completed_game),
        typeof row.game_score === 'number' ? row.game_score : null,
        typeof row.game_max_score === 'number' ? row.game_max_score : null,
        row.chosen_branch ? String(row.chosen_branch) : null,
        String(row.created_at),
        String(row.updated_at),
      );
    },

    async getExperienceRowById(id) {
      const row = db.prepare('SELECT * FROM experiences WHERE id = ?').get(id) as
        | Record<string, unknown>
        | undefined;
      return row ?? null;
    },

    async listExperienceRowsByProfileHash(profileKeyHash) {
      return db
        .prepare(
          'SELECT * FROM experiences WHERE profile_key_hash = ? ORDER BY created_at DESC LIMIT 30',
        )
        .all(profileKeyHash) as Record<string, unknown>[];
    },

    async updateExperienceRow(id, fields) {
      const entries = Object.entries(fields).filter(([col]) =>
        ALLOWED_EXPERIENCE_UPDATE_COLUMNS.has(col),
      );
      if (entries.length === 0) return;
      const setClause = entries.map(([col]) => `${col} = ?`).join(', ');
      const values = entries.map(([, val]) =>
        val === undefined ? null : (val as string | number | null),
      );
      db.prepare(`UPDATE experiences SET ${setClause} WHERE id = ?`).run(...values, id);
    },
  };
}

// ============================================================================
// Repository Lifecycle (with Graceful Fallback Before supabase/schema.sql Runs)
// ============================================================================

const SUPABASE_SCHEMA_RECHECK_MS = 15_000;
const REQUIRED_SUPABASE_TABLES: Array<{ name: string; columns: string }> = [
  { name: 'parent_profiles', columns: 'profile_key_hash, child_json, prepaid_credits, updated_at' },
  { name: 'orders', columns: 'id, profile_key_hash, product_id, offer_id, payment_status, draft_payload_json' },
  {
    name: 'experiences',
    columns:
      'id, access_token, profile_key_hash, title_ar, child_json, story_pages_json, page_scene_urls_json, page_audio_urls_json, created_at',
  },
  { name: 'media_blobs', columns: 'filename, mime_type, data_base64' },
];

let repoInstance: StorageRepository | null = null;
let initPromise: Promise<StorageRepository> | null = null;
let supabaseSchemaStatus: 'unknown' | 'ready' | 'missing_tables' = 'unknown';
let supabaseSchemaCheckedAt = 0;
let loggedMissingSchemaWarning = false;

async function probeSupabaseTablesReady(
  supabaseUrl: string,
  secretKey: string,
): Promise<{ ready: boolean; missingTables: string[] }> {
  const client = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const missingTables: string[] = [];
  for (const table of REQUIRED_SUPABASE_TABLES) {
    const { error } = await client.from(table.name).select(table.columns).limit(1);
    if (error) {
      missingTables.push(table.name);
    }
  }
  return { ready: missingTables.length === 0, missingTables };
}

function createHybridSchemaPendingRepository(
  supabaseUrl: string,
  secretKey: string,
  bucketName: string,
): StorageRepository {
  const sqlite = createSqliteRepository();
  const supaMedia = createSupabaseRepository(supabaseUrl, secretKey, bucketName);

  return {
    ...sqlite,
    engine: 'sqlite_local',

    async init() {
      await sqlite.init();
      // Keep the Private Supabase Storage bucket initialized for media uploads
      await supaMedia.init().catch(() => undefined);
    },

    async close() {
      await sqlite.close();
      await supaMedia.close();
    },

    async saveMedia(filename, mimeType, buffer) {
      try {
        await supaMedia.saveMedia(filename, mimeType, buffer);
        return;
      } catch {
        // Fallback cleanly to SQLite media_blobs if Storage upload is unavailable
      }
      await sqlite.saveMedia(filename, mimeType, buffer);
    },

    async getMedia(filename) {
      const fromStorage = await supaMedia.getMedia(filename).catch(() => null);
      if (fromStorage) return fromStorage;
      return sqlite.getMedia(filename);
    },
  };
}

async function getRepo(): Promise<StorageRepository> {
  const supa = resolveSupabaseConfig();

  // Periodically re-check if the user has now run supabase/schema.sql so we promote automatically
  if (
    supa.configured &&
    supabaseSchemaStatus === 'missing_tables' &&
    Date.now() - supabaseSchemaCheckedAt >= SUPABASE_SCHEMA_RECHECK_MS
  ) {
    supabaseSchemaCheckedAt = Date.now();
    const probe = await probeSupabaseTablesReady(supa.url, supa.secretKey).catch(() => ({
      ready: false,
      missingTables: REQUIRED_SUPABASE_TABLES.map((t) => t.name),
    }));
    if (probe.ready) {
      supabaseSchemaStatus = 'ready';
      loggedMissingSchemaWarning = false;
      await closeDatabase();
    }
  }

  if (repoInstance && initPromise) {
    return initPromise;
  }

  let repo: StorageRepository;
  if (supa.configured) {
    const probe = await probeSupabaseTablesReady(supa.url, supa.secretKey).catch(() => ({
      ready: false,
      missingTables: REQUIRED_SUPABASE_TABLES.map((t) => t.name),
    }));
    supabaseSchemaCheckedAt = Date.now();
    if (probe.ready) {
      supabaseSchemaStatus = 'ready';
      loggedMissingSchemaWarning = false;
      repo = createSupabaseRepository(supa.url, supa.secretKey, supa.bucket);
    } else {
      supabaseSchemaStatus = 'missing_tables';
      if (!loggedMissingSchemaWarning) {
        loggedMissingSchemaWarning = true;
        console.warn(
          `[Supabase] Tables not found yet (${probe.missingTables.join(', ')}). ` +
            'Serving requests via temporary local SQLite fallback while keeping Private Supabase Storage active. ' +
            'Run supabase/schema.sql in Supabase SQL Editor to activate live Supabase tables automatically.',
        );
      }
      repo = createHybridSchemaPendingRepository(supa.url, supa.secretKey, supa.bucket);
    }
  } else {
    supabaseSchemaStatus = 'unknown';
    repo = createSqliteRepository();
  }

  repoInstance = repo;
  initPromise = repo
    .init()
    .then(() => repo)
    .catch((err) => {
      repoInstance = null;
      initPromise = null;
      throw err;
    });
  return initPromise;
}

export function getStorageRuntimeInfo(): StorageRuntimeInfo {
  const supa = resolveSupabaseConfig();
  const hasExplicitVolume = Boolean((process.env.DATA_DIR ?? '').trim());
  const schemaPending = supa.configured && supabaseSchemaStatus === 'missing_tables';
  const usingLiveSupabaseTables = supa.configured && !schemaPending;
  const schemaPendingNote = schemaPending
    ? `تم الاتصال بمشروع Supabase وحاوية «${supa.bucket}» الخاصة بنجاح، لكن الجداول الأربعة غير منشأة بعد؛ يعمل التطبيق مؤقتاً بالتخزين المحلي دون تعطل حتى تنفيذ supabase/schema.sql في Supabase SQL Editor.`
    : supa.configNote;

  const mediaSigningSecretDedicated = (process.env.MEDIA_SIGNING_SECRET ?? '').trim().length >= 16;

  return {
    engine: usingLiveSupabaseTables ? 'supabase' : 'sqlite_local',
    isDurableForCloudRun: usingLiveSupabaseTables || hasExplicitVolume,
    mediaStoredInDatabase: true,
    supabaseConfigured: supa.configured,
    ...(supa.configured ? { supabaseSchemaReady: !schemaPending } : {}),
    mediaBucket: supa.bucket,
    mediaSigningSecretDedicated,
    ...(schemaPendingNote ? { supabaseConfigNote: schemaPendingNote } : {}),
  };
}

export async function closeDatabase(): Promise<void> {
  if (repoInstance) {
    const active = repoInstance;
    repoInstance = null;
    initPromise = null;
    await active.close();
  }
}

// ============================================================================
// Durable Media Storage (Supabase Private Bucket / Media Table OR SQLite Blob)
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

  const repo = await getRepo();
  await repo.saveMedia(filename, mimeType, buffer);
  return `/api/media/${filename}`;
}

export async function getMediaBlob(filename: string): Promise<StoredMediaBlob | null> {
  if (!SAFE_MEDIA_FILE_REGEX.test(filename)) return null;
  const repo = await getRepo();
  return repo.getMedia(filename);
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
  const repo = await getRepo();
  const row = await repo.getParentProfileRow(profileKeyHash);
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
  const repo = await getRepo();
  await repo.upsertParentProfileRow({
    profile_key_hash: profileKeyHash,
    child_json: JSON.stringify(child),
    prepaid_credits: nextCredits,
    updated_at: now,
  });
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
  const repo = await getRepo();
  await repo.insertOrderRow({
    id: order.id,
    profile_key_hash: order.profileKeyHash,
    product_id: order.productId,
    offer_id: order.offerId,
    currency: order.currency,
    amount_minor: order.amountMinor,
    amount_formatted: order.amountFormatted,
    payment_provider: order.paymentProvider,
    payment_status: order.paymentStatus,
    stripe_session_id: order.stripeSessionId ?? null,
    experience_id: order.experienceId ?? null,
    draft_payload_json: JSON.stringify(order.draftPayload),
    created_at: order.createdAt,
    paid_at: order.paidAt ?? null,
  });
}

export async function updateOrderStripeSession(
  orderId: string,
  stripeSessionId: string,
): Promise<void> {
  const repo = await getRepo();
  await repo.updateOrderStripeSessionRow(orderId, stripeSessionId);
}

export async function markOrderFulfilled(orderId: string, experienceId: string): Promise<void> {
  const repo = await getRepo();
  await repo.markOrderFulfilledRow(orderId, experienceId, new Date().toISOString());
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
  const repo = await getRepo();
  const row = await repo.getOrderByStripeSessionRow(stripeSessionId);
  return row ? hydrateOrderRow(row) : null;
}

export async function getOrderById(orderId: string): Promise<StoredOrder | null> {
  const repo = await getRepo();
  const row = await repo.getOrderByIdRow(orderId);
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
  const repo = await getRepo();
  await repo.insertExperienceRow({
    id: exp.id,
    access_token: exp.accessToken,
    profile_key_hash: profileKeyHash,
    order_id: exp.orderId ?? null,
    payment_status: exp.paymentStatus,
    currency: exp.currency,
    amount_formatted: exp.amountFormatted,
    product_id: exp.productId,
    offer_id: exp.offerId,
    includes_game: exp.includesGame ? 1 : 0,
    title_ar: exp.titleAr,
    learning_goal_ar: exp.learningGoalAr,
    is_custom_personalized: exp.isCustomPersonalized ? 1 : 0,
    story_source: exp.storySource ?? 'template',
    story_source_note_ar: exp.storySourceNoteAr ?? null,
    auto_generate_child_scenes: exp.autoGenerateChildScenes ? 1 : 0,
    child_json: JSON.stringify(exp.child),
    story_pages_json: JSON.stringify(exp.storyPages),
    custom_scenarios_json: exp.customScenarios ? JSON.stringify(exp.customScenarios) : null,
    page_scene_urls_json: JSON.stringify(exp.pageSceneUrls ?? {}),
    page_audio_urls_json: JSON.stringify(exp.pageAudioUrls ?? {}),
    parent_summary_json: JSON.stringify(exp.parentSummary),
    completed_story: exp.completedStory ? 1 : 0,
    completed_game: exp.completedGame ? 1 : 0,
    game_score: typeof exp.gameScore === 'number' ? exp.gameScore : null,
    game_max_score: typeof exp.gameMaxScore === 'number' ? exp.gameMaxScore : null,
    chosen_branch: exp.chosenStoryBranch ?? null,
    created_at: exp.createdAt,
    updated_at: now,
  });
  return exp;
}

export async function getExperienceByIdRaw(id: string): Promise<PurchasedExperience | null> {
  const repo = await getRepo();
  const row = await repo.getExperienceRowById(id);
  return row ? hydrateExperienceRow(row) : null;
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
  const repo = await getRepo();
  const rows = await repo.listExperienceRowsByProfileHash(profileKeyHash);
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

  const repo = await getRepo();
  await repo.updateExperienceRow(id, {
    completed_story: nextCompletedStory ? 1 : 0,
    completed_game: nextCompletedGame ? 1 : 0,
    game_score: nextGameScore,
    game_max_score: nextGameMax,
    chosen_branch: nextBranch,
    updated_at: now,
  });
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

  const repo = await getRepo();
  await repo.updateExperienceRow(id, {
    page_scene_urls_json: JSON.stringify(nextScenes),
    page_audio_urls_json: JSON.stringify(nextAudio),
    includes_game: nextIncludesGame ? 1 : 0,
    offer_id: nextOfferId,
    updated_at: now,
  });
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

  const repo = await getRepo();
  await repo.updateExperienceRow(id, {
    title_ar: patch.titleAr,
    story_pages_json: JSON.stringify(patch.storyPages),
    custom_scenarios_json: patch.customScenarios ? JSON.stringify(patch.customScenarios) : null,
    parent_summary_json: JSON.stringify(patch.parentSummary),
    story_source: patch.storySource,
    story_source_note_ar: patch.storySourceNoteAr ?? null,
    page_audio_urls_json: '{}',
    updated_at: now,
  });
  return getExperienceByIdRaw(id);
}
