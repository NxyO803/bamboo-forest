async function migrate(env) {
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS visitors (h TEXT PRIMARY KEY)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)')
  ]);
  if (await env.DB.prepare("SELECT v FROM meta WHERE k='migrated'").first()) return;

  let cursor;
  do {
    const l = await env.VISITORS.list({ prefix: 'ip:', cursor });
    const rows = l.keys.map(k => k.name.slice(3));
    const stmts = [];
    for (let i = 0; i < rows.length; i += 90) {
      const c = rows.slice(i, i + 90);
      stmts.push(
        env.DB.prepare('INSERT OR IGNORE INTO visitors (h) VALUES ' + c.map(() => '(?)').join(','))
          .bind(...c)
      );
    }
    if (stmts.length) await env.DB.batch(stmts);
    cursor = l.list_complete ? undefined : l.cursor;
  } while (cursor);

  await env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('migrated', '1')").run();
}

export default {
  async fetch(request, env) {
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    };

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('visitor-salt:' + ip));
    const h = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

    let total = 0, err = null;
    try {
      await migrate(env);
      await env.DB.prepare('INSERT OR IGNORE INTO visitors (h) VALUES (?)').bind(h).run();
      total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM visitors').first()).n;
    } catch (e) {
      err = String(e);
    }

    return new Response(JSON.stringify({ total, err }), { headers });
  }
};