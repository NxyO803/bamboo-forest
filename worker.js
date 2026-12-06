
export default {
  async fetch(request, env) {
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    };

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('visitor-salt:' + ip));
    const ipKey = 'ip:' + [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

    let total = 0;
    try {
      total = parseInt((await env.VISITORS.get('total')) || '0', 10);
      if (!(await env.VISITORS.get(ipKey))) {
        total += 1;
        await env.VISITORS.put(ipKey, '1');
        await env.VISITORS.put('total', String(total));
      }
    } catch (e) {
      // KV 오류가 나도 읽은 값은 그대로 반환
    }

    return new Response(JSON.stringify({ total }), { headers });
  }
};