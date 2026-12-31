// eslint-disable-next-line @typescript-eslint/no-require-imports
const nextJest = require("next/jest");

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
  dir: "./",
});

// Add any custom config to be passed to Jest
const customJestConfig = {
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  testEnvironment: "jest-environment-jsdom",
  moduleNameMapper: {
    // Resolve the real import-only package entry while Jest runs CommonJS tests.
    "^@bundu/ui/react/app-brand-mark$":
      "<rootDir>/node_modules/@bundu/ui/dist/react/app-brand-mark.js",
    "^cloudflare:workers$": "<rootDir>/__tests__/cloudflare-workers.ts",
    "^@/(.*)$": "<rootDir>/$1",
  },
  // The Cloudflare rebuild (mukoko-home#30) has its own tests in edge/, and
  // the Google TV app has its own in tv/.
  testPathIgnorePatterns: [
    "/node_modules/",
    "<rootDir>/edge/",
    "<rootDir>/tv/",
  ],
  modulePathIgnorePatterns: ["<rootDir>/edge/", "<rootDir>/tv/"],
  testMatch: [
    "**/__tests__/**/*.(test|spec).[jt]s?(x)",
    "**/?(*.)+(spec|test).[jt]s?(x)",
  ],
  collectCoverageFrom: [
    "app/**/*.{js,jsx,ts,tsx}",
    "components/**/*.{js,jsx,ts,tsx}",
    "lib/**/*.{js,jsx,ts,tsx}",
    "!**/*.d.ts",
    "!**/node_modules/**",
    "!**/.next/**",
  ],
};

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
const buildConfig = createJestConfig(customJestConfig);
module.exports = async () => {
  const config = await buildConfig();
  // jose and the published Mzizi React components ship as ES modules.
  config.transformIgnorePatterns = [
    "/node_modules/(?!(?:\\.pnpm/)?(?:jose[@/]|@bundu(?:\\+ui@|/ui/)))",
    "^.+\\.module\\.(css|sass|scss)$",
  ];
  return config;
};
