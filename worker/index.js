/*
 * Тоғызқұмалақ — Cloudflare Worker.
 *
 * Сайт толығымен статикалық (index.html + css/js), сондықтан Worker тек
 * ASSETS байланыстырғышынан файлдарды береді және белгісіз жолдарды
 * index.html-ге қайтарады. Ешқандай npm тәуелділігі жоқ.
 */
export default {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const url = new URL(request.url);
    const res = await env.ASSETS.fetch(request);
    if (res.status === 404 && !url.pathname.includes(".")) {
      return env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
    }
    return res;
  },
};
