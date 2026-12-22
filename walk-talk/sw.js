// 離線快取：第一次開啟時把所有圖、音檔存起來，之後沒網路也能玩。
// VERSION 和 ASSETS 都由 tools/make_audio.py 自動產生，不要手改。
const VERSION = 'walk-talk-a510c537e2';
const ASSETS = ["./", "index.html", "app.js", "levels.json", "manifest.json", "img/icon.png", "img/buddy.webp", "img/hero.webp", "img/npc_s1.webp", "img/npc_s2.webp", "img/npc_s3.webp", "img/npc_s4.webp", "img/npc_s5.webp", "img/npc_s6.webp", "img/orchid.webp", "img/rose.webp", "img/sunflower.webp", "audio/s1_t0_c0.mp3", "audio/s1_t0_c1.mp3", "audio/s1_t0_c2.mp3", "audio/s1_t0_npc.mp3", "audio/s1_t1_c0.mp3", "audio/s1_t1_c1.mp3", "audio/s1_t1_c2.mp3", "audio/s1_t1_npc.mp3", "audio/s1_t2_c0.mp3", "audio/s1_t2_c1.mp3", "audio/s1_t2_c2.mp3", "audio/s1_t2_npc.mp3", "audio/s1_t3_c0.mp3", "audio/s1_t3_c1.mp3", "audio/s1_t3_c2.mp3", "audio/s1_t3_npc.mp3", "audio/s2_t0_c0.mp3", "audio/s2_t0_c1.mp3", "audio/s2_t0_c2.mp3", "audio/s2_t0_npc.mp3", "audio/s2_t1_c0.mp3", "audio/s2_t1_c1.mp3", "audio/s2_t1_c2.mp3", "audio/s2_t1_npc.mp3", "audio/s2_t2_c0.mp3", "audio/s2_t2_c1.mp3", "audio/s2_t2_c2.mp3", "audio/s2_t2_npc.mp3", "audio/s2_t3_c0.mp3", "audio/s2_t3_c1.mp3", "audio/s2_t3_c2.mp3", "audio/s2_t3_npc.mp3", "audio/s3_t0_c0.mp3", "audio/s3_t0_c1.mp3", "audio/s3_t0_c2.mp3", "audio/s3_t0_npc.mp3", "audio/s3_t1_c0.mp3", "audio/s3_t1_c1.mp3", "audio/s3_t1_c2.mp3", "audio/s3_t1_npc.mp3", "audio/s3_t2_c0.mp3", "audio/s3_t2_c1.mp3", "audio/s3_t2_c2.mp3", "audio/s3_t2_npc.mp3", "audio/s3_t3_c0.mp3", "audio/s3_t3_c1.mp3", "audio/s3_t3_c2.mp3", "audio/s3_t3_npc.mp3", "audio/s4_t0_c0.mp3", "audio/s4_t0_c1.mp3", "audio/s4_t0_c2.mp3", "audio/s4_t0_npc.mp3", "audio/s4_t1_c0.mp3", "audio/s4_t1_c1.mp3", "audio/s4_t1_c2.mp3", "audio/s4_t1_npc.mp3", "audio/s4_t2_c0.mp3", "audio/s4_t2_c1.mp3", "audio/s4_t2_c2.mp3", "audio/s4_t2_npc.mp3", "audio/s4_t3_c0.mp3", "audio/s4_t3_c1.mp3", "audio/s4_t3_c2.mp3", "audio/s4_t3_npc.mp3", "audio/s5_t0_c0.mp3", "audio/s5_t0_c1.mp3", "audio/s5_t0_c2.mp3", "audio/s5_t0_npc.mp3", "audio/s5_t1_c0.mp3", "audio/s5_t1_c1.mp3", "audio/s5_t1_c2.mp3", "audio/s5_t1_npc.mp3", "audio/s5_t2_c0.mp3", "audio/s5_t2_c1.mp3", "audio/s5_t2_c2.mp3", "audio/s5_t2_npc.mp3", "audio/s5_t3_c0.mp3", "audio/s5_t3_c1.mp3", "audio/s5_t3_c2.mp3", "audio/s5_t3_npc.mp3", "audio/s6_t0_c0.mp3", "audio/s6_t0_c1.mp3", "audio/s6_t0_c2.mp3", "audio/s6_t0_npc.mp3", "audio/s6_t1_c0.mp3", "audio/s6_t1_c1.mp3", "audio/s6_t1_c2.mp3", "audio/s6_t1_npc.mp3", "audio/s6_t2_c0.mp3", "audio/s6_t2_c1.mp3", "audio/s6_t2_c2.mp3", "audio/s6_t2_npc.mp3", "audio/s6_t3_c0.mp3", "audio/s6_t3_c1.mp3", "audio/s6_t3_c2.mp3", "audio/s6_t3_npc.mp3", "audio/sys_arrive.mp3", "audio/sys_arrive_pocket.mp3", "audio/sys_go.mp3", "audio/sys_go_real.mp3", "audio/sys_great.mp3", "audio/sys_pick.mp3", "audio/sys_pocket.mp3", "audio/sys_tryagain.mp3", "audio/sys_unclear.mp3", "audio/w_cactus.mp3", "audio/w_dollars.mp3", "audio/w_five.mp3", "audio/w_flower.mp3", "audio/w_friend.mp3", "audio/w_hello.mp3", "audio/w_hot.mp3", "audio/w_hungry.mp3", "audio/w_juice.mp3", "audio/w_jump.mp3", "audio/w_morning.mp3", "audio/w_name.mp3", "audio/w_noodles.mp3", "audio/w_o-clock.mp3", "audio/w_picture.mp3", "audio/w_red.mp3", "audio/w_small.mp3", "audio/w_welcome.mp3"];
const PREFIX = 'walk-talk-';
self.addEventListener('install', e => {
  // cache:'reload' 直接向網站拿新檔，避免新版裝到瀏覽器暫存的舊檔
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
  // 不自動接管：舊頁面用完舊教材，等使用者按「更新」或下次重開才換版，文字和語音才不會新舊混用
});
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('activate', e => {
  // 只刪自己的舊版；同網域還有別的 App
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(answer(e.request));
});
async function answer(req) {
  const hit = await (await caches.open(VERSION)).match(req.url, { ignoreSearch: true });
  if (!hit) return fetch(req);
  // iPhone 的 Safari 播音檔會要求「一段一段給」（Range），要回 206，不然離線沒聲音
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m || (!m[1] && !m[2])) return hit;
  const buf = await hit.arrayBuffer(), n = buf.byteLength;
  const from = m[1] ? +m[1] : Math.max(0, n - +m[2]);
  const to = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  return new Response(buf.slice(from, to + 1), { status: 206, headers: {
    'Content-Type': hit.headers.get('Content-Type') || 'audio/mpeg', 'Accept-Ranges': 'bytes',
    'Content-Range': `bytes ${from}-${to}/${n}`, 'Content-Length': String(to - from + 1) } });
}
