export default {
  async fetch(request, env) {
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    };

    const kst = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const todayKey = 'today:' + kst;

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('visitor-salt:' + ip));
    const ipKey = 'ip:' + [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

    let today = parseInt((await env.VISITORS.get(todayKey)) || '0', 10) + 1;
    await env.VISITORS.put(todayKey, String(today), { expirationTtl: 172800 });

    let total = parseInt((await env.VISITORS.get('total')) || '0', 10);
    if (!(await env.VISITORS.get(ipKey))) {
      total += 1;
      await env.VISITORS.put(ipKey, '1');
      await env.VISITORS.put('total', String(total));
    }

    return new Response(JSON.stringify({ today, total }), { headers });
  }
};