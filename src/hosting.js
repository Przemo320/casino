'use strict';

function databaseConfig(raw) {
  if (!raw) throw new Error('Ustaw DATABASE_URL.');
  const url = URL.parse(raw);
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.pathname.length < 2)
    throw new Error('Niepoprawny adres PostgreSQL w DATABASE_URL.');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const secure = !local || ['require','verify-ca','verify-full'].includes(url.searchParams.get('sslmode'));
  // Parse credentials separately so URL flags cannot override certificate verification in pg.
  return {
    host: url.hostname.replace(/^\[|\]$/g, ''), port: Number(url.port || 5432),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    ssl: secure ? { rejectUnauthorized: true } : false,
    enableChannelBinding: secure,
    max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 20000,
    application_name: 'respect-casino'
  };
}

function publicOrigin(env) {
  const url = URL.parse(env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || 'http://localhost:' + (env.PORT || 3000));
  if (!url || url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      !(url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))))
    throw new Error('PUBLIC_URL musi być adresem HTTPS bez ścieżki.');
  return url.origin;
}

function startSelfPing(origin, env = process.env, send = fetch) {
  const enabled = env.SELF_PING ?? String(Boolean(env.RENDER_EXTERNAL_URL || new URL(origin).hostname.endsWith('.onrender.com')));
  if (enabled !== 'true' || !origin.startsWith('https://')) return () => {};
  const endpoint = new URL('/ping', origin);
  let pending;
  let healthy = false;
  async function ping() {
    if (pending) return;
    pending = new AbortController();
    try {
      const response = await send(endpoint, {
        signal: AbortSignal.any([pending.signal, AbortSignal.timeout(15000)]),
        redirect: 'error', cache: 'no-store'
      });
      if (response.status !== 200 || await response.text() !== 'OK') throw new Error('ping');
      if (!healthy) console.log('Self-ping OK');
      healthy = true;
    } catch {
      healthy = false;
      if (!pending.signal.aborted) console.warn('Self-ping failed. Check PUBLIC_URL and Render logs.');
    } finally { pending = null; }
  }
  console.log('Self-ping enabled (5 min)');
  const first = setTimeout(ping, 30000);
  const timer = setInterval(ping, 5 * 60000);
  first.unref();
  timer.unref();
  return () => { clearTimeout(first); clearInterval(timer); pending?.abort(); };
}

module.exports = {databaseConfig, publicOrigin, startSelfPing};
