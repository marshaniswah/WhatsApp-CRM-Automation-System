/**
 * ecosystem.config.js
 * PM2 process manager configuration
 * Jalankan: pm2 start ecosystem.config.js
 */

module.exports = {
  apps: [
    {
      name: 'ludo-chatbot',
      script: 'index.js',
      watch: false,
      max_memory_restart: '300M',
      restart_delay: 5000,
      max_restarts: 10,
      exp_backoff_restart_delay: 100,
      env: {
        NODE_ENV: 'production',
        LOG_LEVEL: 'silent',
      },
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: './logs/err.log',
      out_file: './logs/out.log',
      merge_logs: true,
    },
  ],
};
