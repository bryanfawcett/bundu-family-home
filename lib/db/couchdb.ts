import nano from "nano";

/**
 * CouchDB client singleton for server-side usage.
 * Uses nano library to connect to Apache CouchDB.
 *
 * Local dev: docker run -d -p 5984:5984 -e COUCHDB_USER=admin -e COUCHDB_PASSWORD=password apache/couchdb:3
 */

const COUCHDB_URL = process.env.COUCHDB_URL || "http://localhost:5984";
const COUCHDB_USER = process.env.COUCHDB_USER;
const COUCHDB_PASSWORD = process.env.COUCHDB_PASSWORD;

function buildUrl(): string {
  if (COUCHDB_USER && COUCHDB_PASSWORD) {
    const url = new URL(COUCHDB_URL);
    url.username = COUCHDB_USER;
    url.password = COUCHDB_PASSWORD;
    return url.toString();
  }
  return COUCHDB_URL;
}

// Global singleton (survives hot reloads in dev, warm invocations in serverless)
declare global {
  // eslint-disable-next-line no-var
  var _couchClient: nano.ServerScope | undefined;
}

function getCouchClient(): nano.ServerScope {
  if (!global._couchClient) {
    global._couchClient = nano(buildUrl());
  }
  return global._couchClient;
}

const couch = getCouchClient();

// Database names
const DB_NAMES = {
  devices: "mukoko_devices",
  googleTokens: "mukoko_google_tokens",
  signageSettings: "mukoko_signage_settings",
  stocks: "mukoko_stocks",
} as const;

// Track which databases have been initialized
const initializedDbs = new Set<string>();

/**
 * Get a CouchDB database, creating it if it doesn't exist.
 */
async function getDb<T>(name: string): Promise<nano.DocumentScope<T>> {
  if (!initializedDbs.has(name)) {
    try {
      await couch.db.create(name);
    } catch (err: unknown) {
      // 412 = already exists, which is fine
      const statusCode = (err as { statusCode?: number }).statusCode;
      if (statusCode !== 412) {
        throw err;
      }
    }
    initializedDbs.add(name);
  }
  return couch.db.use<T>(name);
}

// --- Document Types ---

export interface CouchDevice {
  _id?: string;
  _rev?: string;
  userId: string | null;
  deviceCode: string;
  name: string;
  type: "tv" | "tablet" | "other";
  isPaired: boolean;
  lastSeenAt: string;
  pairingExpiresAt: string;
  userAgent?: string;
  ipAddress?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CouchGoogleToken {
  _id?: string;
  _rev?: string;
  userId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  scopes: string[];
  userName?: string;
  userEmail?: string;
  userPhoto?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CouchSignageSettings {
  _id?: string;
  _rev?: string;
  userId: string;
  onboardingCompleted: boolean;
  userName: string;
  photoIntervalMs: number;
  temperatureUnit: "metric" | "imperial";
  clockFormat: "12h" | "24h";
  widgetVisibility: {
    weather: boolean;
    stocks: boolean;
    calendar: boolean;
    tasks: boolean;
    photoMeta: boolean;
    clock: boolean;
    portfolio: boolean;
    rates: boolean;
    news: boolean;
  };
  weatherLocation: { lat: number; lon: number; name: string } | null;
  stockSymbols: string[];
  newsPreferences: { sources: string[]; categories: string[] };
  selectedCalendarId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CouchStock {
  _id?: string;
  _rev?: string;
  ticker: string;
  name: string;
  sector?: string;
  industry?: string;
  exchange?: string;
  currency: string;
  marketCap?: number;
  description?: string;
  isActive: boolean;
  lastUpdated: string;
  dataSource: "polygon" | "yahoo" | "manual";
  fetchEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

// --- Database Accessors ---

export const devicesDb = () => getDb<CouchDevice>(DB_NAMES.devices);
export const googleTokensDb = () =>
  getDb<CouchGoogleToken>(DB_NAMES.googleTokens);
export const signageSettingsDb = () =>
  getDb<CouchSignageSettings>(DB_NAMES.signageSettings);
export const stocksDb = () => getDb<CouchStock>(DB_NAMES.stocks);

// --- Helper: find by field (CouchDB view alternative using Mango queries) ---

/**
 * Ensure a Mango index exists for a given field.
 */
async function ensureIndex<T>(
  db: nano.DocumentScope<T>,
  fields: string[],
): Promise<void> {
  try {
    await db.createIndex({ index: { fields } });
  } catch {
    // Index may already exist
  }
}

/**
 * Find documents by a Mango selector.
 */
export async function findBySelector<T>(
  db: nano.DocumentScope<T>,
  selector: Record<string, unknown>,
  options?: { sort?: Array<Record<string, "asc" | "desc">>; limit?: number },
): Promise<T[]> {
  // Ensure indexes for the fields in the selector
  const fields = Object.keys(selector);
  if (fields.length > 0) {
    await ensureIndex(db, fields);
  }

  const result = await db.find({
    selector: selector as nano.MangoSelector,
    sort: options?.sort as unknown as Array<
      string | Record<string, "asc" | "desc">
    >,
    limit: options?.limit,
  });
  return result.docs as T[];
}

/**
 * Find a single document by a Mango selector.
 */
export async function findOneBySelector<T>(
  db: nano.DocumentScope<T>,
  selector: Record<string, unknown>,
): Promise<(T & { _id: string; _rev: string }) | null> {
  const results = await findBySelector(db, selector, { limit: 1 });
  return results.length > 0
    ? (results[0] as T & { _id: string; _rev: string })
    : null;
}

/**
 * Upsert a document: find by selector, update if exists, create if not.
 */
export async function upsertBySelector<
  T extends { _id?: string; _rev?: string },
>(
  db: nano.DocumentScope<T>,
  selector: Record<string, unknown>,
  data: Partial<T>,
): Promise<T & { _id: string; _rev: string }> {
  const existing = await findOneBySelector(db, selector);
  const now = new Date().toISOString();

  if (existing) {
    const updated = { ...existing, ...data, updatedAt: now };
    const response = await db.insert(updated as T & nano.MaybeDocument);
    return { ...updated, _id: response.id, _rev: response.rev } as T & {
      _id: string;
      _rev: string;
    };
  } else {
    const newDoc = { ...data, createdAt: now, updatedAt: now } as unknown as T;
    const response = await db.insert(newDoc as T & nano.MaybeDocument);
    return { ...newDoc, _id: response.id, _rev: response.rev } as T & {
      _id: string;
      _rev: string;
    };
  }
}

// --- Device-specific helpers ---

/**
 * Generate a random 6-digit pairing code.
 */
function generateDeviceCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Generate a unique device code (checks for collisions).
 */
export async function generateUniqueDeviceCode(): Promise<string> {
  const db = await devicesDb();
  let code: string;
  let exists = true;

  while (exists) {
    code = generateDeviceCode();
    const found = await findOneBySelector<CouchDevice>(db, {
      deviceCode: code,
    });
    exists = !!found;
  }

  return code!;
}

export default couch;
