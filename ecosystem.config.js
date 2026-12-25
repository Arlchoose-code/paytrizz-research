const isWin = process.platform === "win32";

module.exports = {
  apps: [
    {
      name: "paytrizz-research-backend",
      cwd: "./backend",
      script: isWin ? "./paytrizz-research-backend.exe" : "./paytrizz-research-backend",
      instances: 1, // Single instance fork mode required for in-memory SSE hub
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      env: {
        APP_ENV: "production",
        APP_PORT: "8080",
        RUN_WORKERS_IN_PROCESS: "true",
      },
    },
    // Optional standalone worker (./cmd/worker) can be split out later if scaling beyond 1 API instance with external pub/sub.
    {
      name: "paytrizz-research-frontend",
      cwd: "./frontend",
      script: "npm",
      args: "start",
      instances: "max",
      exec_mode: "cluster",
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
        PORT: "3000",
      },
    },
  ],
};
