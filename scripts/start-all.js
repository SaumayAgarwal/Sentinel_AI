const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const rootDir = path.resolve(__dirname, '..');

// Load local .env if present (never overrides platform env vars like Render/Vercel)
const rootEnvPath = path.join(rootDir, '.env');
if (fs.existsSync(rootEnvPath)) {
  try {
    require('dotenv').config({ path: rootEnvPath });
  } catch (e) {}
}

const SERVICES = [
  { name: 'GATEWAY', script: 'services/websocket-gateway/index.js', color: '\x1b[33m' },
  { name: 'USER', script: 'services/user-service/index.js', color: '\x1b[36m' },
  { name: 'ORDER', script: 'services/order-service/index.js', color: '\x1b[34m' },
  { name: 'PAYMENT', script: 'services/payment-service/index.js', color: '\x1b[35m' },
  { name: 'INVENTORY', script: 'services/inventory-service/index.js', color: '\x1b[33m' },
  { name: 'BANKING', script: 'services/banking-services/index.js', color: '\x1b[92m' },
  { name: 'INCIDENT', script: 'services/incident-service/index.js', color: '\x1b[32m' },
  { name: 'RECOVERY', script: 'services/recovery-service/index.js', color: '\x1b[35m' },
  { name: 'NOTIF', script: 'services/notification-service/index.js', color: '\x1b[90m' },
  { name: 'AI', script: 'services/sentinel-ai/server.js', color: '\x1b[45m\x1b[37m' },
  { name: 'MONITOR', script: 'services/monitoring-service/index.js', color: '\x1b[31m' }
];

const RESET = '\x1b[0m';
const children = [];

const gatewayPort = process.env.PORT || process.env.PORT_GATEWAY || '3009';
process.env.PORT_GATEWAY = gatewayPort;

const useSingleProcess =
  process.env.SINGLE_PROCESS === 'true' ||
  (process.env.RENDER === 'true' && process.env.SINGLE_PROCESS !== 'false');

console.log(`🚀 Starting SentinelAI Backend Services (${useSingleProcess ? 'Single-Process Low-RAM' : 'Multi-Process'} Mode, Gateway Port: ${gatewayPort})...`);

if (useSingleProcess) {
  for (const svc of SERVICES) {
    const fullPath = path.join(rootDir, svc.script);
    try {
      require(fullPath);
      console.log(`${svc.color}[${svc.name}]${RESET} Loaded in-process (${svc.script})`);
    } catch (err) {
      console.error(`${svc.color}[${svc.name}]${RESET} Failed to start: ${err.message}`);
    }
  }

  // Keep process alive and log initial memory footprint
  setTimeout(() => {
    const rssMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
    console.log(`📊 Single-process RSS memory footprint: ${rssMb} MB`);
  }, 3000);
} else {
  SERVICES.forEach(svc => {
    const fullPath = path.join(rootDir, svc.script);

    const childEnv = {
      ...process.env,
      PORT_GATEWAY: gatewayPort
    };

    // Only the GATEWAY service should use the platform's public PORT
    if (svc.name !== 'GATEWAY') {
      delete childEnv.PORT;
    }

    const child = spawn(process.execPath, [fullPath], {
      cwd: rootDir,
      env: childEnv,
      stdio: ['inherit', 'pipe', 'pipe']
    });

    const prefix = `${svc.color}[${svc.name}]${RESET} `;

    child.stdout.on('data', (data) => {
      const lines = data.toString().trimEnd().split('\n');
      lines.forEach(line => console.log(`${prefix}${line}`));
    });

    child.stderr.on('data', (data) => {
      const lines = data.toString().trimEnd().split('\n');
      lines.forEach(line => console.error(`${prefix}${line}`));
    });

    child.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        console.error(`${prefix}Process exited with code ${code}`);
      }
    });

    children.push(child);
  });
}

const cleanup = () => {
  console.log('\n🛑 Shutting down all microservices...');
  children.forEach(child => {
    try {
      child.kill('SIGTERM');
    } catch (e) {}
  });
  setTimeout(() => process.exit(0), 1000);
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
