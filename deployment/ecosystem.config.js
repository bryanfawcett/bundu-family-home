/**
 * PM2 Ecosystem Configuration for Bundu Family Portfolio Manager
 *
 * Usage:
 *   pm2 start ecosystem.config.js
 *   pm2 status
 *   pm2 logs bundu-portfolio
 *   pm2 restart bundu-portfolio
 *   pm2 stop bundu-portfolio
 */

module.exports = {
  apps: [
    {
      // Main Next.js application
      name: "bundu-portfolio",
      script: "npx",
      args: "pnpm start",
      cwd: "/opt/bundu-family",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      error_file: "./logs/pm2-error.log",
      out_file: "./logs/pm2-output.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      merge_logs: true,
    },
    {
      // Price fetcher service (background cron jobs)
      name: "bundu-price-fetcher",
      script: "npx",
      args: "pnpm run price-fetcher",
      cwd: "/opt/bundu-family",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "production",
      },
      error_file: "./logs/fetcher-error.log",
      out_file: "./logs/fetcher-output.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      merge_logs: true,
    },
  ],
};
