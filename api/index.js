// Vercel Serverless Function entrypoint for DAMA-Connect Express API
process.env.VERCEL = process.env.VERCEL || '1';
process.env.NODE_ENV = process.env.NODE_ENV || 'production';

// Support Supabase / Vercel Marketplace Postgres env vars automatically
if (!process.env.DATABASE_URL) {
  const fallbackDbUrl =
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_DB_URL;
  if (fallbackDbUrl) {
    process.env.DATABASE_URL = fallbackDbUrl;
  }
}

const serverModule = require('../server/dist/server.js');
const app = serverModule.default || serverModule;

module.exports = (req, res) => {
  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    if (parsed.pathname === '/api/index' || parsed.searchParams.has('__apiPath')) {
      const apiPath = (parsed.searchParams.get('__apiPath') || '').replace(/^\/+/, '');
      parsed.searchParams.delete('__apiPath');
      const qs = parsed.searchParams.toString();
      req.url = `/api/${apiPath}${qs ? `?${qs}` : ''}`;
    }
  } catch {
    // Keep original req.url if parsing fails
  }

  return app(req, res);
};
