import path from 'path';
import globalSetup from './global-setup';

async function bootstrap() {
  const rutaDbE2e = path.resolve(__dirname, '../prisma/e2e.db');
  process.env.DATABASE_URL = `file:${rutaDbE2e}`;
  process.env.PORT = process.env.PORT || '3942';
  process.env.NODE_ENV = 'test';

  await globalSetup();
  await import('../src/server');
}

bootstrap().catch((err) => {
  console.error('[E2E-SERVER-BOOTSTRAP-ERROR]', err);
  process.exit(1);
});
