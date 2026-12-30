const { loadEnvConfig } = require('@next/env');
const { PrismaClient } = require('@prisma/client');

function validate(env) {
  const db = new URL(env.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(db.protocol) ||
      db.pathname !== '/map_admin_dev' || db.username !== 'map_admin_dev' ||
      !db.password || db.password.includes('CHANGE_DB_PASSWORD') ||
      (db.searchParams.get('schema') || 'public') !== 'public') {
    throw new Error('Use the separate map_admin_dev database and role, schema public.');
  }
  const site = new URL(env.NEXTAUTH_URL);
  if (site.protocol !== 'https:' || site.origin !== env.NEXTAUTH_URL.replace(/\/$/, '') ||
      site.hostname.endsWith('.invalid')) throw new Error('Set NEXTAUTH_URL to the HTTPS origin of the panel.');
  if (!env.NEXTAUTH_SECRET || env.NEXTAUTH_SECRET.trim().length < 32) throw new Error('Generate a private NEXTAUTH_SECRET.');
  if (env.MAP_IR_BASE_URL && new URL(env.MAP_IR_BASE_URL).protocol !== 'https:') {
    throw new Error('Use HTTPS for the map services URL.');
  }
}

async function check() {
  const fs = require('node:fs');
  if (!fs.existsSync('.env') || ['.env.local', '.env.production', '.env.production.local'].some(f => fs.existsSync(f))) {
    throw new Error('Use a single .env in the project directory.');
  }
  loadEnvConfig(process.cwd(), false);
  validate(process.env);
  const db = new PrismaClient();
  try {
    const [target] = await db.$queryRaw`
      SELECT current_database() AS name, current_user::text AS role,
        EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public') AS populated,
        to_regclass('public."_prisma_migrations"') IS NOT NULL AND
        to_regclass('public."AdminUser"') IS NOT NULL AS panel,
        to_regclass('public.migrations') IS NOT NULL AS laravel`;
    if (target.name !== 'map_admin_dev' || target.role !== 'map_admin_dev' ||
        target.laravel || (target.populated && !target.panel)) {
      throw new Error('Database identity check failed.');
    }
    console.log('Develop environment and PostgreSQL target verified.');
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module) {
  check().catch(err => {
    console.error(err.constructor === Error ? err.message : 'Check develop URLs, credentials and PostgreSQL connectivity.');
    process.exitCode = 1;
  });
}
module.exports = { validate };
