const BASE = 148; // 기존 방문자 수 (지금 화면 숫자로 맞추세요)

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

    let total = BASE;
    try {
      const r = await env.DB.batch([
        env.DB.prepare('CREATE TABLE IF NOT EXISTS visitors (h TEXT PRIMARY KEY)'),
        env.DB.prepare('INSERT OR IGNORE INTO visitors (h) VALUES (?)').bind(h),
        env.DB.prepare('SELECT COUNT(*) AS n FROM visitors')
      ]);
      total = BASE + r[2].results[0].n;
    } catch (e) {}

    return new Response(JSON.stringify({ total }), { headers });
  }
};