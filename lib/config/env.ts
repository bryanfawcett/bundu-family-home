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
