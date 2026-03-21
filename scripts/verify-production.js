#!/usr/bin/env node
/**
 * Verify production deployment and print exact VK Dev values.
 * Usage: node scripts/verify-production.js <FRONTEND_URL> [BACKEND_URL]
 * Example: node scripts/verify-production.js https://vk-leads-search.vercel.app https://vk-leads-backend.onrender.com
 */

const [frontendUrl, backendUrl] = process.argv.slice(2);

if (!frontendUrl) {
  console.error('\nUsage: node scripts/verify-production.js <FRONTEND_URL> [BACKEND_URL]');
  console.error('Example: node scripts/verify-production.js https://vk-leads-search.vercel.app https://vk-leads-backend.onrender.com\n');
  process.exit(1);
}

const clean = (u) => (u || '').replace(/\/$/, '');

async function check(name, url, path = '') {
  const full = url + path;
  try {
    const res = await fetch(full, { redirect: 'follow' });
    if (res.ok) return { ok: true, status: res.status };
    return { ok: false, status: res.status };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function main() {
  const fe = clean(frontendUrl);
  const be = backendUrl ? clean(backendUrl) : null;

  console.log('\n=== Production Verification ===\n');

  const feCheck = await check('Frontend', fe);
  console.log('Frontend:', fe);
  console.log('  Status:', feCheck.ok ? `OK (${feCheck.status})` : feCheck.error || `HTTP ${feCheck.status}`);
  if (!feCheck.ok) {
    console.log('  FIX: Deploy to Vercel, set VITE_API_URL + VITE_VK_APP_ID, get URL from Domains');
  }

  if (be) {
    const healthCheck = await check('Backend', be, '/health');
    console.log('\nBackend:', be);
    console.log('  /health:', healthCheck.ok ? `OK (${healthCheck.status})` : healthCheck.error || `HTTP ${healthCheck.status}`);
    if (!healthCheck.ok) {
      console.log('  FIX: Deploy to Render, set DATABASE_URL, CORS_ORIGIN, VK_SECRET_KEY, ADMIN_*');
    }
  }

  console.log('\n--- VK Dev (Размещение) ---');
  console.log('Desktop URL =', fe);
  console.log('Mobile URL  =', fe);
  console.log('\n(No trailing slash, HTTPS only, must open in browser)\n');
}

main().catch(console.error);
