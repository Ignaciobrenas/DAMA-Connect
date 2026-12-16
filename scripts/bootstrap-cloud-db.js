/**
 * Idempotent Cloud PostgreSQL Bootstrap (Supabase / Neon / Render)
 * 1. Pushes full Prisma PostgreSQL schema safely without data loss.
 * 2. Seeds corporate tenants, roles, users, and sample CRM data ONLY if the DB is empty.
 */
const { execSync } = require('child_process');
const path = require('path');

const dbUrl =
  process.env.DIRECT_URL ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  process.env.SUPABASE_DB_URL;

if (!dbUrl) {
  console.error('[DAMA-Connect] ERROR: Define DATABASE_URL (o POSTGRES_URL_NON_POOLING) antes de ejecutar este script.');
  process.exit(1);
}

const env = { ...process.env, DATABASE_URL: dbUrl };
const rootDir = path.resolve(__dirname, '..');

async function run() {
  console.log('[1/3] Generando Prisma Client para PostgreSQL...');
  execSync('npx --prefix server prisma generate --schema=prisma/schema.prisma', {
    cwd: rootDir,
    stdio: 'inherit',
    env,
  });

  console.log('[2/3] Sincronizando esquema completo en PostgreSQL (prisma db push)...');
  execSync('npx --prefix server prisma db push --schema=prisma/schema.prisma --skip-generate', {
    cwd: rootDir,
    stdio: 'inherit',
    env,
  });

  console.log('[3/3] Comprobando si la base de datos requiere seed inicial...');
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  try {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      console.log('      Base de datos vacía. Ejecutando seed inicial de DAMA-Connect...');
      execSync('npm --prefix server run db:seed', {
        cwd: rootDir,
        stdio: 'inherit',
        env,
      });
      console.log('      [OK] Seed completado con éxito.');
    } else {
      console.log(`      [OK] La base de datos ya contiene ${userCount} usuarios. Seed omitido para preservar datos.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('[DAMA-Connect] Error durante bootstrap:', err.message || err);
  process.exit(1);
});
