import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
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
} from '../lib/storyProductEngine.ts';

const DATA_ROOT = path.resolve(process.cwd(), 'data');
export const MEDIA_DIR = path.resolve(DATA_ROOT, 'media');
const DB_PATH = path.resolve(DATA_ROOT, 'hikaya.db');

fs.mkdirSync(MEDIA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS parent_profiles (
    profile_key TEXT PRIMARY KEY,
    child_json TEXT NOT NULL,
    prepaid_credits INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    profile_key TEXT NOT NULL,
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
    profile_key TEXT NOT NULL,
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

  CREATE INDEX IF NOT EXISTS idx_experiences_profile ON experiences(profile_key, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_orders_stripe_session ON orders(stripe_session_id);
`);

export interface StoredParentProfile {
  profileKey: string;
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
  upgradeExperienceId?: string;
}

export interface StoredOrder {
  id: string;
  profileKey: string;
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

export function generateSecureId(prefix: string, bytes = 4): string {
  return `${prefix}-${crypto.randomBytes(bytes).toString('hex').toUpperCase()}`;
}

export function generateAccessToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function tokensMatch(expected: string, candidate: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(candidate, 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

const SAFE_MEDIA_FILE_REGEX = /^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|wav)$/;

export function saveMediaBuffer(
  prefix: string,
  ext: 'png' | 'jpg' | 'webp' | 'wav',
  buffer: Buffer,
): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'asset';
  const suffix = crypto.randomBytes(6).toString('hex');
  const filename = `${safePrefix}_${suffix}.${ext}`;
  const fullPath = path.resolve(MEDIA_DIR, filename);
  if (!fullPath.startsWith(MEDIA_DIR + path.sep)) {
    throw new Error('Invalid media output path');
  }
  fs.writeFileSync(fullPath, buffer);
  return `/api/media/${filename}`;
}

export function resolveSafeMediaPath(filename: string): string | null {
  if (!SAFE_MEDIA_FILE_REGEX.test(filename)) return null;
  const resolved = path.resolve(MEDIA_DIR, filename);
  if (!resolved.startsWith(MEDIA_DIR + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  return resolved;
}

export function getParentProfile(profileKey: string): StoredParentProfile | null {
  const stmt = db.prepare(
    'SELECT profile_key, child_json, prepaid_credits, updated_at FROM parent_profiles WHERE profile_key = ?',
  );
  const row = stmt.get(profileKey) as
    | {
        profile_key: string;
        child_json: string;
        prepaid_credits: number;
        updated_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    profileKey: row.profile_key,
    child: JSON.parse(row.child_json) as ChildProfile,
    prepaidCredits: Number(row.prepaid_credits) || 0,
    updatedAt: row.updated_at,
  };
}

export function upsertParentProfile(
  profileKey: string,
  child: ChildProfile,
  setCredits?: number,
): StoredParentProfile {
  const existing = getParentProfile(profileKey);
  const nextCredits =
    typeof setCredits === 'number'
      ? Math.max(0, Math.floor(setCredits))
      : existing?.prepaidCredits ?? 0;
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO parent_profiles (profile_key, child_json, prepaid_credits, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(profile_key) DO UPDATE SET
      child_json = excluded.child_json,
      prepaid_credits = excluded.prepaid_credits,
      updated_at = excluded.updated_at
  `);
  stmt.run(profileKey, JSON.stringify(child), nextCredits, now);
  return {
    profileKey,
    child,
    prepaidCredits: nextCredits,
    updatedAt: now,
  };
}

export function adjustParentCredits(profileKey: string, delta: number): number {
  const existing = getParentProfile(profileKey);
  const nextCredits = Math.max(0, (existing?.prepaidCredits ?? 0) + delta);
  const now = new Date().toISOString();
  if (existing) {
    const stmt = db.prepare(
      'UPDATE parent_profiles SET prepaid_credits = ?, updated_at = ? WHERE profile_key = ?',
    );
    stmt.run(nextCredits, now, profileKey);
  }
  return nextCredits;
}

export function createOrderRecord(order: StoredOrder): void {
  const stmt = db.prepare(`
    INSERT INTO orders (
      id, profile_key, product_id, offer_id, currency, amount_minor, amount_formatted,
      payment_provider, payment_status, stripe_session_id, experience_id, draft_payload_json,
      created_at, paid_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    order.id,
    order.profileKey,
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
  );
}

export function updateOrderStripeSession(orderId: string, stripeSessionId: string): void {
  const stmt = db.prepare('UPDATE orders SET stripe_session_id = ? WHERE id = ?');
  stmt.run(stripeSessionId, orderId);
}

export function markOrderFulfilled(orderId: string, experienceId: string): void {
  const now = new Date().toISOString();
  const stmt = db.prepare(
    "UPDATE orders SET payment_status = 'paid', experience_id = ?, paid_at = ? WHERE id = ?",
  );
  stmt.run(experienceId, now, orderId);
}

function hydrateOrderRow(row: Record<string, unknown>): StoredOrder {
  return {
    id: String(row.id),
    profileKey: String(row.profile_key),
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

export function getOrderByStripeSession(stripeSessionId: string): StoredOrder | null {
  const stmt = db.prepare('SELECT * FROM orders WHERE stripe_session_id = ?');
  const row = stmt.get(stripeSessionId) as Record<string, unknown> | undefined;
  return row ? hydrateOrderRow(row) : null;
}

export function getOrderById(orderId: string): StoredOrder | null {
  const stmt = db.prepare('SELECT * FROM orders WHERE id = ?');
  const row = stmt.get(orderId) as Record<string, unknown> | undefined;
  return row ? hydrateOrderRow(row) : null;
}

function hydrateExperienceRow(row: Record<string, unknown>): PurchasedExperience {
  const id = String(row.id);
  const accessToken = String(row.access_token);
  return {
    id,
    accessToken,
    profileKey: String(row.profile_key),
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
    gameScore: row.game_score === null || row.game_score === undefined ? undefined : Number(row.game_score),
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

export function saveExperienceRecord(exp: PurchasedExperience): PurchasedExperience {
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO experiences (
      id, access_token, profile_key, order_id, payment_status, currency, amount_formatted,
      product_id, offer_id, includes_game, title_ar, learning_goal_ar, is_custom_personalized,
      child_json, story_pages_json, custom_scenarios_json, page_scene_urls_json,
      page_audio_urls_json, parent_summary_json, completed_story, completed_game,
      game_score, game_max_score, chosen_branch, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    exp.id,
    exp.accessToken,
    exp.profileKey ?? 'guest',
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
  );
  return exp;
}

export function getExperienceByIdRaw(id: string): PurchasedExperience | null {
  const stmt = db.prepare('SELECT * FROM experiences WHERE id = ?');
  const row = stmt.get(id) as Record<string, unknown> | undefined;
  return row ? hydrateExperienceRow(row) : null;
}

export function getExperienceAuthorized(id: string, token: string): PurchasedExperience | null {
  const exp = getExperienceByIdRaw(id);
  if (!exp) return null;
  if (!tokensMatch(exp.accessToken, token)) return null;
  return exp;
}

export function listExperiencesByProfile(profileKey: string): PurchasedExperience[] {
  const stmt = db.prepare(
    'SELECT * FROM experiences WHERE profile_key = ? ORDER BY created_at DESC LIMIT 30',
  );
  const rows = stmt.all(profileKey) as Record<string, unknown>[];
  return rows.map(hydrateExperienceRow);
}

export function updateExperienceProgress(
  id: string,
  token: string,
  patch: {
    completedStory?: boolean;
    completedGame?: boolean;
    gameScore?: number;
    gameMaxScore?: number;
    chosenStoryBranch?: 'a' | 'b';
  },
): PurchasedExperience | null {
  const existing = getExperienceAuthorized(id, token);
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

  const stmt = db.prepare(`
    UPDATE experiences
    SET completed_story = ?, completed_game = ?, game_score = ?, game_max_score = ?,
        chosen_branch = ?, updated_at = ?
    WHERE id = ?
  `);
  stmt.run(
    nextCompletedStory ? 1 : 0,
    nextCompletedGame ? 1 : 0,
    nextGameScore,
    nextGameMax,
    nextBranch,
    now,
    id,
  );
  return getExperienceByIdRaw(id);
}

export function updateExperienceAssets(
  id: string,
  token: string,
  patch: {
    pageSceneUrls?: Record<string, string>;
    pageAudioUrls?: Record<string, string>;
    includesGame?: boolean;
    offerId?: OfferTierId;
  },
): PurchasedExperience | null {
  const existing = getExperienceAuthorized(id, token);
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

  const stmt = db.prepare(`
    UPDATE experiences
    SET page_scene_urls_json = ?, page_audio_urls_json = ?, includes_game = ?, offer_id = ?, updated_at = ?
    WHERE id = ?
  `);
  stmt.run(
    JSON.stringify(nextScenes),
    JSON.stringify(nextAudio),
    nextIncludesGame ? 1 : 0,
    nextOfferId,
    now,
    id,
  );
  return getExperienceByIdRaw(id);
}
