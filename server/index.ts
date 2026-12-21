import fs from 'node:fs';
import path from 'node:path';
import { buildApp } from './app.js';

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? '127.0.0.1';
const dataDir = process.env.DATA_DIR ?? path.resolve(process.cwd(), 'data');
const webDistEnv = process.env.WEB_DIST ?? path.resolve(process.cwd(), 'dist', 'web');
const webDist = fs.existsSync(path.join(webDistEnv, 'index.html')) ? webDistEnv : null;

const app = await buildApp({
  dataDir,
  webDist,
  logger: process.env.LOG_LEVEL !== 'silent',
});

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'Останавливаю сервер');
  await app.close();
  process.exit(0);
};
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

try {
  await app.listen({ port, host });
  app.log.info(
    { port, host, dataDir, web: webDist ? webDist : 'только API (Vite dev)' },
    'Кабинет покупателя запущен',
  );
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
