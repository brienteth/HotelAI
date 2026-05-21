module.exports = {
  apps: [
    {
      name: 'otelai-server',
      cwd: '/Users/bl10buer/Desktop/OtelAI',
      script: 'npx',
      args: 'tsx src/index.ts',
      env: {
        NODE_ENV: 'production',
      },
      output_file: 'logs/server.log',
      error_file: 'logs/server-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      autorestart: true,
      restart_delay: 3000,
      max_restarts: 10,
      watch: ['src', 'public', '.env'],
    },
    {
      name: 'otelai-dashboard',
      cwd: '/Users/bl10buer/Desktop/OtelAI/dashboard',
      script: 'npx',
      args: 'next start -p 3000',
      env: {
        NODE_ENV: 'production',
        NEXT_PUBLIC_API_URL: 'http://localhost:4000',
      },
      output_file: 'logs/dashboard.log',
      error_file: 'logs/dashboard-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      autorestart: true,
      restart_delay: 3000,
      max_restarts: 10,
    },
  ],
};
