import { createServer } from 'node:http';
import { config } from './config.js';
import { createApp } from './app.js';

const server = createServer(createApp());
server.requestTimeout = 30_000;
server.headersTimeout = 10_000;

server.listen(config.port, config.host, () => {
  const c = config.copilot;
  console.log(`🏛️  Musée 2046 ouvert sur http://localhost:${config.port}`);
  console.log(`🤖 Copilote Mnémo : fournisseur=${c.provider} modèle=${c.model}${c.forceDegraded ? ' (mode dégradé forcé)' : ''}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
