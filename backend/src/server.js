const app = require('./app');
const env = require('./config/env');

const server = app.listen(env.port, () => {
  console.log(`\n🍵 [PociPOS Backend] Server berjalan di http://localhost:${env.port}`);
  console.log(`📡 [PociPOS Backend] Endpoint Health: http://localhost:${env.port}/api/health\n`);
});

process.on('SIGINT', () => {
  server.close(() => {
    process.exit(0);
  });
});
