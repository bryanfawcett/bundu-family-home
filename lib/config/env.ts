/**
 * Environment Variable Validation
 *
 * Validates and provides type-safe access to environment variables.
 * Warns about missing or invalid configuration.
 */

export interface EnvConfig {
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
  google: {
    clientId: string | null;
    clientSecret: string | null;
    redirectUri: string;
    isConfigured: boolean;
  };
  openWeatherMap: {
    key: string | null;
    isConfigured: boolean;
  };
  signage: {
    stockSymbols: string[];
    photosAlbumId: string | null;
  };
  stytch: {
    publicToken: string | null;
    secret: string | null;
    projectId: string | null;
    isConfigured: boolean;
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
    mongodb: {
      uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/bundu-portfolio',
      isConfigured: !!process.env.MONGODB_URI,
    },
    apis: {
      polygon: {
        key: process.env.NEXT_PUBLIC_POLYGON_API_KEY || null,
        isConfigured: !!process.env.NEXT_PUBLIC_POLYGON_API_KEY,
        isPlaceholder: process.env.NEXT_PUBLIC_POLYGON_API_KEY === 'your_polygon_api_key_here',
      },
    },
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || null,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || null,
      redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3123/api/auth/google/callback',
      isConfigured: !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET,
    },
    openWeatherMap: {
      key: process.env.NEXT_PUBLIC_OPENWEATHERMAP_API_KEY || null,
      isConfigured: !!process.env.NEXT_PUBLIC_OPENWEATHERMAP_API_KEY,
    },
    signage: {
      stockSymbols: process.env.SIGNAGE_STOCK_SYMBOLS
        ? process.env.SIGNAGE_STOCK_SYMBOLS.split(',').map(s => s.trim())
        : ['AAPL', 'MSFT', 'GOOG', 'AMZN', 'TSLA'],
      photosAlbumId: process.env.SIGNAGE_GOOGLE_PHOTOS_ALBUM_ID || null,
    },
    stytch: {
      publicToken: process.env.NEXT_PUBLIC_STYTCH_PUBLIC_TOKEN || null,
      secret: process.env.STYTCH_SECRET || null,
      projectId: process.env.STYTCH_PROJECT_ID || null,
      isConfigured:
        !!process.env.NEXT_PUBLIC_STYTCH_PUBLIC_TOKEN &&
        !!process.env.STYTCH_SECRET &&
        !!process.env.STYTCH_PROJECT_ID,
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
  if (!config.mongodb.isConfigured) {
    console.warn(
      '⚠️  MONGODB_URI not set in environment. Using default: mongodb://localhost:27017/bundu-portfolio'
    );
  }

  if (config.apis.polygon.isPlaceholder) {
    console.warn(
      '⚠️  Polygon API key is set to placeholder value. Using Yahoo Finance fallback for stock data.'
    );
  }

  if (!config.apis.polygon.isConfigured) {
    console.info(
      'ℹ️  Polygon API key not configured. Using Yahoo Finance for stock data.'
    );
  }

  return config;
}

/**
 * Get validated environment configuration
 */
export const env = validateEnv();
