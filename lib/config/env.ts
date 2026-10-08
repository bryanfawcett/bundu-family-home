/**
 * Environment Variable Validation
 *
 * Validates and provides type-safe access to environment variables.
 * Warns about missing or invalid configuration.
 */

export interface EnvConfig {
  // CouchDB (primary document store — replaces MongoDB)
  couchdb: {
    url: string;
    user: string | null;
    password: string | null;
    isConfigured: boolean;
  };
  // Supabase (retiring — historical stock prices)
  supabase: {
    url: string | null;
    serviceRoleKey: string | null;
    isConfigured: boolean;
  };
  // MongoDB (legacy — active during migration)
  mongodb: {
    uri: string;
    isConfigured: boolean;
  };
  apis: {
    polygon: {
      key: string | null;
      isConfigured: boolean;
      isPlaceholder: boolean;
    };
  };
  signage: {
    stockSymbols: string[];
  };
  cron: {
    secret: string | null;
    isConfigured: boolean;
  };
  flyio: {
    apiUrl: string | null;
    isConfigured: boolean;
  };
}

/**
 * Validates environment variables and returns typed configuration
 */
export function validateEnv(): EnvConfig {
  const config: EnvConfig = {
    couchdb: {
      url: process.env.COUCHDB_URL || "http://localhost:5984",
      user: process.env.COUCHDB_USER || null,
      password: process.env.COUCHDB_PASSWORD || null,
      isConfigured: !!process.env.COUCHDB_URL,
    },
    supabase: {
      url: process.env.NEXT_PUBLIC_SUPABASE_URL || null,
      serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || null,
      // Same check as isSupabaseConfigured() in lib/db/supabase.ts: the
      // server client needs the URL and the service role key.
      isConfigured:
        !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
        !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    },
    mongodb: {
      uri:
        process.env.MONGODB_URI || "mongodb://localhost:27017/bundu-portfolio",
      isConfigured: !!process.env.MONGODB_URI,
    },
    apis: {
      polygon: {
        key: process.env.NEXT_PUBLIC_POLYGON_API_KEY || null,
        isConfigured: !!process.env.NEXT_PUBLIC_POLYGON_API_KEY,
        isPlaceholder:
          process.env.NEXT_PUBLIC_POLYGON_API_KEY ===
          "your_polygon_api_key_here",
      },
    },
    signage: {
      stockSymbols: process.env.SIGNAGE_STOCK_SYMBOLS
        ? process.env.SIGNAGE_STOCK_SYMBOLS.split(",").map((s) => s.trim())
        : ["AAPL", "MSFT", "GOOG", "AMZN", "TSLA"],
    },
    cron: {
      secret: process.env.CRON_SECRET || null,
      isConfigured: !!process.env.CRON_SECRET,
    },
    flyio: {
      apiUrl: process.env.FLY_API_URL || null,
      isConfigured: !!process.env.FLY_API_URL,
    },
  };

  // Validation warnings
  if (!config.couchdb.isConfigured) {
    console.info(
      "ℹ️  COUCHDB_URL not set. Using default: http://localhost:5984",
    );
  }

  if (!config.supabase.isConfigured) {
    console.warn(
      "⚠️  Supabase not configured. Stock price history will be empty.",
    );
  }

  if (config.mongodb.isConfigured) {
    console.info(
      "ℹ️  MongoDB still configured (legacy). Migration to CouchDB + Supabase in progress.",
    );
  }

  if (config.apis.polygon.isPlaceholder) {
    console.warn(
      "⚠️  Polygon API key is set to placeholder value. Using Yahoo Finance fallback for stock data.",
    );
  }

  return config;
}

/**
 * Get validated environment configuration
 */
export const env = validateEnv();
