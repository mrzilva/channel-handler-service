module.exports = {
  apps: [
    {
      name: "channel-handler-service",
      script: "./dist/index.js",
      cwd: "./",
      instances: 1,
      wait_ready: true,
      autorestart: true,
      restart_delay: 5000,
      max_memory_restart: "500M",
    },
  ],
};
