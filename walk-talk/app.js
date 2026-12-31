'use strict';
/* 田尾散步說英語 Walk & Talk in Tianwei
 * 整合：花精靈（走路、跟隨隊伍）＋ 彭彭企鵝（陪你聊天的小幫手）
 * 完全離線：對話腳本在 levels.json，語音是微軟 Edge TTS 預錄的 mp3（tools/make_audio.py）。
 * 角色還沒定名 → 改下面 CHAR 就能整套換人。
 */
const CHAR = {
  hero:  { img: 'img/hero.webp',  name: '小旅人', h: 74 },          // 玩家
  buddy: { img: 'img/buddy.webp', name: '小幫手', h: 58 },           // 陪伴角色
  npc: st => `img/npc_${st.who || st.id}.webp`,                      // 各站說話的人；各級共用六位，who＝s1～s6
  sprites: ['img/sunflower.webp', 'img/rose.webp', 'img/orchid.webp'] // 每完成一站加入一隻
};
const WORLD = { w: 1200, h: 2300 };
const START = { x: 300, y: 2110 };
const PX_PER_STEP = 28;       // 換算「步數」
const DOOR = new URLSearchParams(location.search).has('door');      // 補習班門口版：網址加 ?door，見 journey.js
const ARENA = new URLSearchParams(location.search).get('door') === 'arena' ? 'https://bluewhale-learning.com/efetl/door/' : '';      // 從門口「單字擂台賽」過來的（?door=arena）：可以換遊戲，沒人玩就回去
// 門口的直式大電視（1080×1920）：整頁放大到像平板一樣大，字和按鈕才看得清楚、按得到
let Z = 1;
function fitDoor() {
  Z = DOOR && innerWidth >= 900 && innerHeight > innerWidth ? innerWidth / 600 : 1;
  document.documentElement.style.zoom = Z === 1 ? '' : Z; document.documentElement.style.setProperty('--z', Z);
}
fitDoor(); addEventListener('resize', fitDoor);
const SAVE_KEY = DOOR ? 'walktalk-door' : 'walktalk-v1';

const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
let DATA, LV, S, save, view = { scale: 1, w: 0, h: 0 }, cam = { x: 0, y: 0 };
const IMG = {};
let bg = null, last = 0, toastT = 0, running = false;

/* ---------- 讀資料、存檔 ---------- */
function loadSave() {
  try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { save = {}; }
  save.levels = save.levels || {};
  save.mode = save.mode || 'screen';      // 'screen' 螢幕上走｜'real' 真的走路（手機計步）
}
const isReal = () => save.mode === 'real';
function lvSave(id) { const v = save.levels[id] = save.levels[id] || {}; v.done = v.done || {}; v.words = v.words || {}; v.play = v.play || {}; v.steps = v.steps || 0; return v; }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { if (!persist.warned) { persist.warned = true; toast('⚠️ 這個瀏覽器不能存進度，關掉後星星會不見。請不要用無痕模式。'); } } }

addEventListener('storage', e => { if (e.key === SAVE_KEY && e.newValue && document.hidden) loadSave(); });      // 別的分頁存了新進度，在背景的這頁跟著更新
function loadImg(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; IMG[src] = i; }); }

/* ---------- 聲音 ---------- */
let rec = null;               // 正在錄的那一次：{ on, stream, mr, timer }
const player = new Audio();
function play(src) {
  if (rec || sr) return Promise.resolve();      // 錄音、辨識中不播放，免得錄進去
  return new Promise(res => {
    player.pause(); player.src = src; player.currentTime = 0;
    player.onended = res; player.onerror = res;
    player.play().catch(res);
  });
}
const slug = w => w.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
let actx;
function ding(ok) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state !== 'running') actx.resume();
    const fs = ok ? [660, 880] : [300, 220];
    fs.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = f; o.type = 'sine'; g.gain.value = 0.07;
      o.connect(g); g.connect(actx.destination);
      const t = actx.currentTime + i * 0.11; o.start(t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.stop(t + 0.2);
    });
  } catch (e) {}
}

/* ---------- 首頁 ---------- */
function renderMode() {
  document.querySelectorAll('#modeBox [data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === save.mode));
  $('modeNote').innerHTML = isReal()
    ? '👟 帶著手機真的走路，走夠步數才到下一站（可以放進口袋走）。<br><b>⚠️ 請和大人一起，在安全的地方走（校園、公園、人行道）；走路時看前面，聽到「到了」先停下來，再看手機。</b>'
    : '📱 小旅人自己會走到下一站。在家、在教室都能玩。';
}
/* ---------- 地圖 ---------- */
function placeHero(x, y) {
  S.hero.x = x; S.hero.y = y; S.path = []; S.trail = [];
  for (let i = 0; i < 60; i++) S.trail.push({ x, y: Math.min(WORLD.h - 10, y + i * 6) });
}
function openLevel(lv, p) {              // 把地圖準備好，小旅人站在 p
  if (LV !== lv) bg = null;
  LV = lv;
  const sv = lvSave(lv.id);
  S = { hero: { x: p.x, y: p.y, face: 1, walk: 0 }, path: [], trail: [], words: [], dist: 0, auto: 0 };
  // 路上的單字：放在實際走的路線上（legOf），左右稍微錯開，走過去一定撿得到
  lv.stations.forEach(st => {
    const [A, B] = legOf(st), L = Math.hypot(B.x - A.x, B.y - A.y);
    st.words.forEach((w, j) => {
      const t = (j + 1) / (st.words.length + 1);
      const side = j % 2 ? 20 : -20;
      S.words.push({ en: w[0], zh: w[1], st: st.id, x: A.x + (B.x - A.x) * t - (B.y - A.y) / L * side, y: A.y + (B.y - A.y) * t + (B.x - A.x) / L * side, got: !!sv.words[w[0]] });
    });
  });
  placeHero(p.x, p.y);
  if (!bg) buildBg();
  $('map').classList.add('on'); resize(); updHud();
  const vw = view.w / view.scale, vh = view.h / view.scale;
  cam.x = Math.max(0, Math.min(WORLD.w - vw, p.x - vw / 2)); cam.y = Math.max(0, Math.min(WORLD.h - vh, p.y - vh * 0.55));
  if (!running) { running = true; requestAnimationFrame(loop); }
}
function unlocked(st) {
  const i = LV.stations.indexOf(st);
  return i === 0 || !!lvSave(LV.id).done[LV.stations[i - 1].id];
}
/* ---------- 背景地圖（畫一次） ---------- */
function seeded(s) { return () => (s = (s * 16807) % 2147483647, (s - 1) / 2147483646); }
function buildBg() {
  bg = document.createElement('canvas'); bg.width = WORLD.w; bg.height = WORLD.h;
  const g = bg.getContext('2d'), R = seeded(7);
  g.fillStyle = '#cfe6b4'; g.fillRect(0, 0, WORLD.w, WORLD.h);
  // 花田：一塊塊彩色花行（田尾是花卉之鄉）
  const cols = ['#f2c14e', '#e8728a', '#f08a4b', '#b58ad9', '#ffffff', '#f5e04a'];
  for (let i = 0; i < 26; i++) {
    const x = R() * (WORLD.w - 260), y = R() * (WORLD.h - 200), w = 160 + R() * 160, h = 110 + R() * 110;
    g.fillStyle = '#b5d695'; roundRect(g, x, y, w, h, 14); g.fill();
    const c = cols[(R() * cols.length) | 0];
    for (let yy = y + 14; yy < y + h - 8; yy += 16) for (let xx = x + 12; xx < x + w - 8; xx += 14) {
      g.fillStyle = '#7fae5c'; g.fillRect(xx - 1, yy + 2, 2, 5);
      g.fillStyle = c; g.beginPath(); g.arc(xx + (R() - .5) * 3, yy, 4, 0, 7); g.fill();
    }
  }
  // 溫室（白色長棚）
  for (let i = 0; i < 8; i++) {
    const x = R() * (WORLD.w - 200), y = R() * WORLD.h;
    g.fillStyle = 'rgba(255,255,255,.75)'; roundRect(g, x, y, 150, 60, 30); g.fill();
    g.strokeStyle = 'rgba(160,190,200,.7)'; g.lineWidth = 2;
    for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(x + k * 25, y + 4); g.lineTo(x + k * 25, y + 56); g.stroke(); }
  }
  // 圳溝
  g.strokeStyle = '#8cc7e0'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath();
  g.moveTo(-20, 1700); g.bezierCurveTo(400, 1640, 700, 1820, 1220, 1560); g.stroke();
  g.beginPath(); g.moveTo(1100, -20); g.bezierCurveTo(1000, 700, 1180, 1100, 1060, 1570); g.stroke();
  // 樹
  for (let i = 0; i < 70; i++) {
    const x = R() * WORLD.w, y = R() * WORLD.h;
    g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(x, y + 14, 16, 6, 0, 0, 7); g.fill();
    g.fillStyle = ['#5f9e4a', '#4f8d3d', '#73ad55'][i % 3]; g.beginPath(); g.arc(x, y, 16 + R() * 8, 0, 7); g.fill();
  }
  // 散步路線（一日遊順序）
  const pts = [START, ...LV.stations.map(st => legOf(st)[1])];   // 路畫在實際走的路線上
  [['#d9c9a3', 58], ['#efe3c2', 46]].forEach(([c, w]) => {
    g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath();
    pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke();
  });
  g.setLineDash([10, 14]); g.strokeStyle = '#c8b27f'; g.lineWidth = 3; g.beginPath();
  pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); g.setLineDash([]);
  // 路過的地點（示意，沒有對話）
  [['🏛️', '鄉公所', 'Township Office', 1000, 2000], ['📮', '郵局', 'Post Office', 160, 2080], ['🚲', '自行車道', 'Bike Path', 160, 760]].forEach(([e, zh, en, x, y]) => {
    g.globalAlpha = .55; g.font = '40px sans-serif'; g.textAlign = 'center'; g.fillText(e, x, y);
    g.font = '600 15px sans-serif'; g.fillStyle = '#3d4f43'; g.fillText(zh + ' ' + en, x, y + 26);
    g.globalAlpha = 1;
  });
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* ---------- 移動 ---------- */
const clampX = x => Math.max(30, Math.min(WORLD.w - 30, x)), clampY = y => Math.max(60, Math.min(WORLD.h - 20, y));
function legOf(st) {                    // 上一站 → 這一站
  const i = LV.stations.indexOf(st), prev = i ? LV.stations[i - 1] : START;
  return [{ x: prev.x, y: prev.y + (i ? 70 : 0) }, { x: st.x, y: st.y + 70 }];
}
function update(dt) {
  const h = S.hero, t = S.path[0];
  if (t) {
    const dx = t.x - h.x, dy = t.y - h.y, d = Math.hypot(dx, dy), step = S.auto * dt;
    if (d <= Math.max(6, step)) S.path.shift();
    else {
      h.x = clampX(h.x + dx / d * step); h.y = clampY(h.y + dy / d * step);
      if (dx) h.face = dx > 0 ? 1 : -1;
      h.walk += dt * 10; S.dist += step;
      const sv = lvSave(LV.id);
      if (S.dist >= PX_PER_STEP) { sv.steps += Math.floor(S.dist / PX_PER_STEP); S.dist %= PX_PER_STEP; updHud(); }
      // 跟隨用的足跡
      const lt = S.trail[0];
      if (Math.hypot(lt.x - h.x, lt.y - h.y) > 6) { S.trail.unshift({ x: h.x, y: h.y }); S.trail.length = Math.min(S.trail.length, 400); }
      pickWords();
    }
  }
  // 鏡頭
  const vw = view.w / view.scale, vh = view.h / view.scale;
  const tx = Math.max(0, Math.min(WORLD.w - vw, h.x - vw / 2)), ty = Math.max(0, Math.min(WORLD.h - vh, h.y - vh * 0.55));
  cam.x += (tx - cam.x) * Math.min(1, dt * 6); cam.y += (ty - cam.y) * Math.min(1, dt * 6);
}
function pickWords() {
  for (const w of S.words) {
    if (w.got || Math.hypot(w.x - S.hero.x, w.y - S.hero.y) > 40) continue;
    w.got = true; lvSave(LV.id).words[w.en] = 1; persist(); updHud();
    ding(true); play(`audio/w_${slug(w.en)}.mp3`);
    toast(`<span class="wordcard">⭐ ${w.en}</span><br>${w.zh}`, true);
  }
}
/* ---------- 繪圖 ---------- */
function resize() {
  const dpr = Math.min(2, (devicePixelRatio || 1) * Z);
  view.w = innerWidth / Z; view.h = innerHeight / Z;
  cv.width = view.w * dpr; cv.height = view.h * dpr;
  view.scale = Math.max(0.6, Math.min(1.3, view.w / 560));
  view.dpr = dpr;
}
addEventListener('resize', () => { if (LV) resize(); });
function drawImg(src, x, y, h, flip, bob = 0) {
  const im = IMG[src]; if (!im || !im.width) return;
  const w = h * im.width / im.height;
  ctx.save(); ctx.translate(x, y - bob); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
}
function shadow(x, y, r) { ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * .35, 0, 0, 7); ctx.fill(); }
function draw(t) {
  ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, -cam.x * view.dpr * view.scale, -cam.y * view.dpr * view.scale);
  ctx.drawImage(bg, 0, 0);
  const sv = lvSave(LV.id), nx = jSt(J.sid);
  // 單字星星
  ctx.textAlign = 'center';
  for (const w of S.words) {
    if (w.got) continue;
    const b = Math.sin(t / 300 + w.x) * 4, y = w.y - b;
    ctx.fillStyle = 'rgba(255,214,90,.35)'; ctx.beginPath(); ctx.arc(w.x, y, 26 + Math.sin(t / 200 + w.y) * 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff7d6'; ctx.strokeStyle = '#e9a23b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(w.x, y, 19, 0, 7); ctx.fill(); ctx.stroke();
    ctx.font = '22px sans-serif'; ctx.fillText('⭐', w.x, y + 8);
  }
  // 站點
  for (const st of LV.stations) {
    const done = sv.done[st.id], open = unlocked(st), glow = st === nx;
    if (glow) {
      const r = 58 + Math.sin(t / 250) * 6;
      ctx.fillStyle = 'rgba(233,162,59,.28)'; ctx.beginPath(); ctx.arc(st.x, st.y, r, 0, 7); ctx.fill();
    }
    ctx.fillStyle = open ? '#fffaf0' : '#e7e1d2'; ctx.strokeStyle = done ? '#2f7d5b' : glow ? '#e9a23b' : '#b9ad8f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(st.x, st.y, 42, 0, 7); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = open ? 1 : .45; ctx.font = '42px sans-serif'; ctx.fillText(st.emoji, st.x, st.y + 15); ctx.globalAlpha = 1;
    if (!open) { ctx.font = '22px sans-serif'; ctx.fillText('🔒', st.x + 32, st.y - 26); }
    // 名牌
    const label = `${st.name_zh} ${st.name_en}`;
    ctx.font = '700 17px sans-serif'; const lw = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(255,250,240,.96)'; roundRect(ctx, st.x - lw / 2, st.y - 82, lw, 30, 15); ctx.fill();
    ctx.fillStyle = '#24352b'; ctx.fillText(label, st.x, st.y - 61);
    if (done) { ctx.font = '18px sans-serif'; ctx.fillText('🌟'.repeat(done), st.x, st.y + 66); }
    // NPC
    shadow(st.x + 66, st.y + 38, 17); drawImg(CHAR.npc(st), st.x + 66, st.y + 38, (st.who || st.id) === 's5' ? 66 : 78, true);
  }
  // 隊伍：花精靈在後、小幫手緊跟、玩家最前
  const h = S.hero, n = Object.keys(sv.done).length;
  const items = [];
  for (let i = n - 1; i >= 0; i--) items.push({ src: CHAR.sprites[i % CHAR.sprites.length], p: S.trail[Math.min(S.trail.length - 1, 19 + i * 7)], h: 44, k: i });
  items.push({ src: CHAR.buddy.img, p: S.trail[Math.min(S.trail.length - 1, 11)], h: CHAR.buddy.h, k: 99 });
  items.sort((a, b) => a.p.y - b.p.y);
  for (const it of items) { shadow(it.p.x, it.p.y, 16); drawImg(it.src, it.p.x, it.p.y, it.h, it.p.x > h.x, Math.abs(Math.sin(t / 160 + it.k)) * 4); }
  shadow(h.x, h.y, 20);
  drawImg(CHAR.hero.img, h.x, h.y, CHAR.hero.h, h.face < 0, S.path.length ? Math.abs(Math.sin(h.walk)) * 5 : 0);
}
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if ($('map').classList.contains('on') && !$('dlg').classList.contains('on')) update(dt);
  if ($('map').classList.contains('on')) draw(now);
  requestAnimationFrame(loop);
}

/* ---------- 真的走路：手機計步 ----------
 * 用加速度感應器（devicemotion）偵測腳步：去掉重力後的晃動超過門檻＝一步。
 * 防亂搖：兩步間隔至少 0.3 秒；停下超過 2 秒後的第一下先不算，要連續走第二步才一起算。
 * 只有 App 開著、螢幕亮著時才會計步（網頁在背景收不到感應器），所以會請求「螢幕不要自動關」。
 */
const Ped = { on: false, got: false, base: 9.8, sm: 9.8, up: false, lastT: 0, pend: 0, checkT: 0, msg: null, run: 0, lastMove: -1e9, run2: 0 };
const Tour = { on: false, phase: '', msg: null, plays: 0 };      // 邊走邊玩（walk.js）
const tourWalk = () => Tour.on && Tour.phase === 'walk' && $('tour').classList.contains('on') && document.visibilityState === 'visible';
const walking = () => !$('safe').classList.contains('on') && tourWalk();
async function askMotion() {      // iPhone／iPad 要先問權限；其他裝置直接可用
  if (typeof DeviceMotionEvent === 'undefined') return 'nosensor';
  if (typeof DeviceMotionEvent.requestPermission !== 'function') return null;
  try { return await DeviceMotionEvent.requestPermission() === 'granted' ? null : 'denied'; } catch (e) { return 'denied'; }
}
async function startPed() {
  wakeOn();
  if (Ped.on) return;
  const run = ++Ped.run, err = await askMotion();
  if (run !== Ped.run || !Tour.on) return;      // 等權限時已經離開
  if (err) return realMsg(err);
  Object.assign(Ped, { on: true, got: false, msg: null, up: false, pend: 0, lastT: 0 });
  addEventListener('devicemotion', onMotion);
  Ped.checkT = setTimeout(() => { if (!Ped.got) realMsg('nosensor'); }, 3500);
  updReal();
}
function stopPed() {
  Ped.run++; clearTimeout(Ped.checkT); removeEventListener('devicemotion', onMotion);
  Object.assign(Ped, { on: false, got: false, msg: null, up: false, pend: 0, lastT: 0 });
  wakeOff();
}
function onMotion(e) {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  if (!Ped.got) { Ped.got = true; Ped.msg = null; if (Tour.msg === 'nosensor') Tour.msg = null; updReal(); }
  const m = Math.hypot(a.x, a.y, a.z);
  Ped.base += (m - Ped.base) * 0.02;     // 慢慢跟著重力
  Ped.sm += (m - Ped.sm) * 0.35;         // 平滑一下
  if (Ped.sm - Ped.base > 1.3 && performance.now() - Ped.lastMove > 300) {      // 不管在哪個畫面，記下「還在走」
    const n = performance.now(); Ped.run2 = n - Ped.lastMove < 1200 ? Ped.run2 + 1 : 1; Ped.lastMove = n;
    if (Tour.on && Tour.phase === 'play' && Ped.run2 >= 8) tMoving();
  }
  if (!walking() || Pocket.quiet()) { Ped.up = false; Ped.pend = 0; Ped.lastT = 0; return; }   // 對話中、首頁的晃動不留到下一段
  const d = Ped.sm - Ped.base, now = performance.now();
  if (!Ped.up && d > 1.3 && now - Ped.lastT > 300) {
    Ped.up = true;
    if (!Ped.lastT || now - Ped.lastT > 2000) Ped.pend = 1;            // 剛起步：先記著
    else { realStep(Ped.pend + 1); Ped.pend = 0; }
    Ped.lastT = now;
  } else if (Ped.up && d < 0.3) Ped.up = false;
}
function realStep(n = 1) { if (walking()) tStep(n); }
function updReal() { updPocket(); if (Tour.on && Tour.phase === 'walk') tDraw(); }
function realMsg(kind) { Ped.msg = Tour.msg = kind; if (kind === 'denied') Tour.deny = (Tour.deny || 0) + 1; updReal(); }      // deny：這次開啟後被拒絕幾次
function setMode(m) {
  save.mode = m; persist();
  if (m !== 'real') stopPed(); else askMotion();      // 首頁先問權限，出發才開始計步
  renderMode();
}
/* ---------- 口袋模式 ----------
 * 不是真的鎖定（網頁鎖定後收不到感應器）：全黑畫面蓋住、螢幕保持開著，長按 2 秒才解開。
 */
const Pocket = { on: false, t0: 0, holdT: 0, holdId: null, remT: 0, note: '', quiet: () => Pocket.on && (performance.now() - Pocket.t0 < 3000 || !!Pocket.holdT) };   // 放進、拿出口袋的晃動不算步
function updPocket() {
  if (!Pocket.on) return; const left = tLeft(), z = hubInfo(J.sid).zh; $('pocket').classList.toggle('arrive', !left);
  $('pkMsg').innerHTML = left ? `🌙 口袋模式<br>再走 ${left} 步 → ${z}${Pocket.note ? '<br>' + Pocket.note : ''}` : `到了！${z}<br>先停下來，再長按解開`;
}
const NOTE_WAKE = '⚠️ 這支手機可能會自動關螢幕，關掉就不會計步。請關閉「低耗電模式」，或把「自動鎖定」時間調長。';
async function openPocket() {
  Object.assign(Pocket, { on: true, t0: performance.now(), note: '' });
  $('pocket').classList.add('on'); $('tour').inert = true; updPocket();
  play('audio/sys_pocket.mp3');
  await wakeOn();
  if (Pocket.on && !wake) { Pocket.note = NOTE_WAKE; updPocket(); }
}
function closePocket() {
  endHold(); clearInterval(Pocket.remT); Pocket.remT = 0; Pocket.on = false;
  $('pocket').classList.remove('on', 'arrive'); $('tour').inert = false; updReal();
  if (Tour.on && Tour.phase === 'walk' && !tLeft()) tArrive();
}
function pocketArrive() {          // 沒拿出來就每 12 秒再提醒一次，最多 3 次
  let n = 0; const say = () => play('audio/sys_arrive_pocket.mp3');
  say(); clearInterval(Pocket.remT);
  Pocket.remT = setInterval(() => { if (++n > 2) return clearInterval(Pocket.remT); if (document.visibilityState === 'visible') say(); }, 12000);
}
function startHold(id) {
  endHold(); Pocket.holdId = id; $('pkHold').classList.add('hold');
  Pocket.holdT = setTimeout(closePocket, 2000);
}
function endHold() { clearTimeout(Pocket.holdT); Pocket.holdT = 0; Pocket.holdId = null; $('pkHold').classList.remove('hold'); }
$('pkHold').addEventListener('pointerdown', e => { if (e.isPrimary) { e.preventDefault(); startHold(e.pointerId); } });
$('pocket').addEventListener('pointerdown', e => { if (!e.isPrimary) endHold(); });      // 兩點以上＝誤觸
$('pkHold').addEventListener('pointermove', e => {
  if (e.pointerId !== Pocket.holdId) return;
  const r = $('pkHold').getBoundingClientRect();
  if (Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) > r.width / 2 + 10) endHold();
});
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, e => { if (e.pointerId === Pocket.holdId) endHold(); }));
$('pkHold').addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) startHold('key'); });
$('pkHold').addEventListener('keyup', endHold);
$('pkHold').addEventListener('blur', endHold);
$('pocket').addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (!Pocket.on) return;
  endHold();
  if (document.visibilityState === 'visible') { Pocket.t0 = performance.now(); Pocket.note = '⚠️ 剛才螢幕關掉或離開過，那段路沒有計步。'; updPocket(); }
});

let wake = null, wakeReq = null;
const needWake = () => Tour.on || DOOR;
function wakeOn() {                    // 同時只申請一個；拿到時已離開走路模式就馬上放掉，螢幕才不會一直亮
  if (!navigator.wakeLock || wake) return Promise.resolve();
  return wakeReq = wakeReq || (async () => {
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (!needWake()) { lock.release(); return; }
      wake = lock;
      lock.addEventListener('release', () => {
        if (wake === lock) wake = null;
        if (Pocket.on && document.visibilityState === 'visible') { Pocket.note = NOTE_WAKE; updPocket(); wakeOn(); }
      });
    } catch (e) {} finally { wakeReq = null; }
  })();
}
function wakeOff() { try { wake && wake.release(); } catch (e) {} wake = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && needWake()) wakeOn();
  if (document.visibilityState === 'hidden') { stopListen(); stopRec(); Object.assign(Ped, { up: false, pend: 0, lastT: 0 }); } });      // 切到別的 App：停止收音，腳步重新起算

/* ---------- HUD ---------- */
function updHud() {
  const sv = lvSave(LV.id);
  $('steps').textContent = '👣 ' + sv.steps;
  $('wordsN').textContent = '⭐ ' + Object.keys(sv.words).length + '/' + S.words.length;
  $('starsN').textContent = '🌟 ' + Object.values(sv.done).reduce((a, b) => a + b, 0);
}
function toast(msg, html) {
  const el = $('toast'); el[html ? 'innerHTML' : 'textContent'] = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- 對話 ---------- */
let D = null, recUrl = null;
function startTalk(st) {
  D = { st, i: 0, miss: 0, zh: false, tries: 0 };
  $('dlg').classList.add('on'); renderTurn();
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
const turnsOf = st => DOOR ? st.turns.slice(0, 3) : st.turns;      // 門口版只聊 3 句
function renderTurn() {
  const st = D.st, t = st.turns[D.i];
  const order = shuffle(t.choices.map((c, j) => ({ c, j })));
  const npcSrc = `audio/${st.id}_t${D.i}_npc.mp3`;
  const why = st.speak ? noSpeech() : 'x', spk = !why;         // spk：這一題先用說的
  D.tries = D.bad = 0; D.answered = false; D.short = DOOR;      // 門口版：說得短也算
  $('panel').innerHTML = `
    <div class="top"><span style="font-size:30px">${st.emoji}</span>
      <div class="place">${st.name_zh}<small>${st.name_en}</small></div>
      <div class="dots">${turnsOf(st).map((_, k) => `<i class="${k < D.i ? 'ok' : k === D.i ? 'on' : ''}"></i>`).join('')}</div>
      <button class="x" id="dx">✕</button></div>
    <div class="npc ${D.zh ? '' : 'zhoff'}" id="npcRow"><div class="face"><img src="${CHAR.npc(st)}" alt="${st.npc}"></div>
      <div class="bub"><div class="who">${st.npc}</div><div class="en">${t.say}</div>${t.pic ? `<div class="pic">${t.pic}</div>` : ''}<div class="zh">${t.zh}</div>
        <div style="margin-top:6px"><button class="ico" id="again">🔊 再聽一次</button><button class="ico" id="zhB">中文</button></div></div></div>
    <div class="helper"><img src="${CHAR.buddy.img}" alt=""><div id="tip">${jLock() ? '👇 看一句，按 🎤 念出來！也可以說自己的話。' : spk && DOOR ? '👇 點一句，或按 🎤 念出來！也可以說自己的話。' : spk ? (D.i === 0 ? `我是${CHAR.buddy.name}！聽完按 🎤，用英文回答。${LV.tip || '說一個單字也可以喔！'}` : '換你說！' + (LV.tip || '說一個單字也可以。')) : why !== 'x' ? why : D.i === 0 ? `我是${CHAR.buddy.name}！聽聽看，選出最好的回答。` : '選出最好的回答吧！'}</div></div>
    ${spk ? `<div class="spk" id="spk"><button class="mic" id="mic">🎤 按這裡說英文</button>
      <div class="heard" id="heard"></div>
      <div class="row" ${DOOR ? 'hidden' : ''}><button class="ico" id="helpB">💡 幫我</button><span class="starter" id="starter"></span></div>
      <div class="priv">🔒 按下才會聽。聲音會送到網路辨識，我們不會保存錄音。</div></div>` : ''}
    <div class="ch${jLock() ? ' look' : ''}" ${spk && !DOOR ? 'hidden' : ''}>${order.map(o => `<div class="c" data-j="${o.j}"><button class="t">${o.c[0]}<small class="zhc" ${D.zh ? '' : 'hidden'}>${o.c[1]}</small></button><button class="p" aria-label="聽">🔊</button></div>`).join('')}</div>
    <div class="say" id="say">
      <button class="ico" id="hearMe">🔊 聽正確說法</button>
      <button class="ico rec" id="recB">🎤 跟著說</button>
      <button class="ico" id="playMe" hidden>▶️ 聽我自己</button>
    </div>
    <button class="big next" id="nextB" hidden>${D.i < turnsOf(st).length - 1 ? '下一句 Next ➜' : '完成 Finish 🎉'}</button>`;
  $('dx').onclick = jQuit;
  $('again').onclick = () => play(npcSrc);
  $('zhB').onclick = () => { D.zh = !D.zh; $('npcRow').classList.toggle('zhoff', !D.zh); document.querySelectorAll('.zhc').forEach(e => e.hidden = !D.zh); };
  document.querySelectorAll('.c').forEach(el => {
    const j = +el.dataset.j, src = `audio/${st.id}_t${D.i}_c${j}.mp3`;
    el.querySelector('.p').onclick = () => play(src);
    el.querySelector('.t').onclick = () => choose(el, j, src);
  });
  if (jLock()) jLook(document.querySelector('#panel .ch'));
  if (spk) { $('mic').onclick = listen; $('helpB').onclick = help; }
  play(npcSrc);
}
function choose(el, j, src) {
  if (D.answered || jLock()) return;
  const t = D.st.turns[D.i];
  if (t.choices[j][2]) {
    stopListen(); if (DOOR && $('spk')) $('spk').hidden = true;
    D.answered = true; el.classList.add('right'); ding(true);
    $('tip').textContent = ['答對了！Great!', '好棒！Good job!', '沒錯！You got it!'][D.i % 3] + ' 也試著說說看。';
    document.querySelectorAll('.c').forEach(c => { if (c !== el) c.style.opacity = .4; });
    play(src).then(() => {});
    $('say').classList.add('on'); $('nextB').hidden = false;
    $('hearMe').onclick = () => play(src);
    setupRec();
    $('nextB').onclick = advance;
  } else {
    D.miss++; el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong'); ding(false);
    $('tip').textContent = '💡 ' + t.hint;
  }
}
function advance() {
  if (!D) return;
  stopRec(); stopListen(); player.pause();
  if (++D.i < turnsOf(D.st).length) renderTurn(); else finishTalk();
}
/* ---------- 口說回答 ----------
 * 用瀏覽器內建語音辨識（要網路）。只看有沒有回答到：levels.json 的 ok＝聽到其中一個字就算對；any＝什麼答案都可以（例如名字）。
 * 沒聽清楚不說孩子錯：第 1 次給開頭提示，第 2 次改成點選項。不能辨識時整題直接用選的。
 */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let sr = null, srOff = '';
function noSpeech() {
  if (jLock()) return '';                                        // 門口版三年級以上：只能用說的，不改成點選
  if (srOff) return srOff;
  if (!SR) return '這個瀏覽器不能聽你說，先用選的，再跟著說。';
  return navigator.onLine === false ? '📶 現在沒有網路，先用選的，再跟著說。' : '';
}
const norm = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
// 是非題常見的其他說法（沒說 yes/no 也算回答到）
const SOFT = "maybe|probably|definitely|absolutely|of course|a little|a bit|a lot|only|just|once|sometimes|never|not|don't|can't|won't|didn't|haven't|sounds good|sorry|nothing|how much|can i|could you|let me";
const answered = (t, heard) => !!matched(t, heard);
function matched(t, heard, loose) {      // loose：第二次說，只要有說到東西就算
  heard = heard.filter(x => !norm(x) || norm(x).replace(G_DUN, ' ').trim());      // 只說「不知道」不算          // 傳回答對的那一句，畫面就顯示那一句
  const say = norm(t.say).split(' '), q = new Set(say);
  return heard.find(raw => {
    const h = norm(raw).replace(G_DUN, ' ').replace(/\s+/g, ' ').trim();
    const w = h.split(' ');
    if (!h || !/[a-z0-9]/.test(h) || (!t.echoOk && w.length >= 3 && w.length >= say.length * .7 && w.every(x => q.has(x)))) return false;      // 只是把題目念回來（或收到喇叭的聲音）
    if (loose && gClean(h).split(' ').some(y => y.length > 1 && !G_FILL.test(y))) return true;
    const x = h;
    return t.any ? !new RegExp(`\\b(?:${t.no})\\b`).test(x) : new RegExp(`\\b(?:${t.ok}${/^yes\|/.test(t.ok) ? '|' + SOFT : ''})\\b`).test(h);
  });
}
// 把分段的辨識結果接起來。Android 有時會把同一段一再回傳（愈來愈長），重複的部分只留一次
function joinParts(parts) {
  let out = '';
  for (const p of parts.map(x => x.trim()).filter(Boolean)) {
    const a = norm(out), b = norm(p);
    if (a && (b === a || b.startsWith(a + ' '))) out = p;
    else if (!a || !(a.startsWith(b + ' ') && b.split(' ').length > 2)) out += (out ? ' ' : '') + p;
  }
  return out;
}
function listen() {
  if (sr) {                                                      // 再按一次＝說完了；有些手機不會回報結束，2 秒後自己收尾
    const me = sr; if (me.stopping) return;
    me.stopping = true; clearTimeout(me.timer); $('mic').textContent = '⏳ 等一下…';
    try { me.r.stop(); } catch (e) {}
    me.timer = setTimeout(() => { try { me.r.abort(); } catch (e) {} me.done(); }, 2000); return;
  }
  if (!D || D.answered) return;
  if (!SR) { $('tip').textContent = J_MIC; return; }
  player.pause();
  const me = sr = { r: new SR(), heard: [], err: '', talk: D, i: D.i }, r = me.r, b = $('mic');
  r.lang = 'en-US'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = (LV.min || 1) >= 4;      // 國中以上要說比較長，中間停頓不結束，按一下才算說完
  b.classList.add('live'); b.textContent = '👂 我在聽…說完按這裡'; $('panel').classList.add('recording'); $('heard').textContent = '';
  const done = me.done = () => {
    if (sr !== me) return;
    clearTimeout(me.timer); clearTimeout(me.quiet); sr = null;
    $('panel').classList.remove('recording'); b.classList.remove('live'); b.textContent = '🎤 再說一次';
    if (D === me.talk && D.i === me.i && !D.answered) judge(me);
  };
  r.onresult = e => {
    const all = [...e.results], n = Math.max(...all.map(x => x.length));
    me.heard = Array.from({ length: n }, (_, k) => joinParts(all.map(x => (x[k] || x[0]).transcript))).filter(Boolean);
    if (sr === me) $('heard').textContent = me.heard[0] ? '👂 ' + me.heard[0] : '';
    if (r.continuous) quiet(7000);                               // 說完 7 秒沒有再說，就當作說完了
  };
  const quiet = ms => { clearTimeout(me.quiet); me.quiet = setTimeout(() => { if (sr === me && !me.stopping) listen(); }, ms); };
  if (r.continuous) {
    quiet(12000);                                                // 12 秒都沒聽到聲音：不要一直等，請他再說一次
    r.onspeechstart = () => { if (sr === me) clearTimeout(me.quiet); };      // 正在說話就不算時間（最長還是 30 秒）
    r.onspeechend = () => { if (sr === me && !me.stopping) quiet(5000); };
  }
  r.onerror = e => { me.err = e.error; };
  r.onend = done;
  me.timer = setTimeout(() => { try { r.stop(); } catch (e) {} setTimeout(() => { try { r.abort(); } catch (e) {} done(); }, 1500); }, r.continuous ? 30000 : 9000);   // 有些手機不會自己結束
  try { r.start(); } catch (e) { me.err = 'start'; done(); }
}
function stopListen() { if (!sr) return; const me = sr; sr = null; clearTimeout(me.timer); clearTimeout(me.quiet); try { me.r.abort(); } catch (e) {} $('panel').classList.remove('recording'); const b = $('mic'); if (b) { b.classList.remove('live'); b.textContent = '🎤 再說一次'; } }
function judge(me) {
  const t = D.st.turns[D.i], st = D.st, i = D.i, talk = D;
  const same = () => D === talk && D.i === i;
  const model = () => {
    const j = t.choices.findIndex(c => c[2]); document.querySelector(`#panel .c[data-j="${j}"]`).classList.add('right');
    $('tip').textContent = `🗣️ 聽一次，再按 🎤 跟著說：${t.choices[j][0]}`; play(`audio/${st.id}_t${i}_c${j}.mp3`);
  };
  if (DOOR) {                                                     // 念了畫面上不合適的那一句：給提示，不算答對
    const near = c => Math.max(0, ...me.heard.slice(0, 1).map(x => { const a = norm(x).split(' '), b = norm(c[0]).split(' '); return gLcs(a, b) / Math.max(a.length, b.length); }));
    const good = Math.max(...t.choices.filter(c => c[2]).map(near)), bad = t.choices.findIndex(c => !c[2] && near(c) >= .9 && near(c) > good);
    if (bad >= 0) {
      const el = document.querySelector(`#panel .c[data-j="${bad}"]`); D.miss++; ding(false); again(el, 'wrong');
      $('heard').textContent = '👂 我聽到：' + me.heard[0]; if (jLock() && ++D.bad >= 2) return model(); $('tip').textContent = '念得很清楚！不過換一句試試看。💡 ' + t.hint; return;
    }
  }
  const first = matched(t, me.heard), hit = first || (D.tries >= 1 && matched(t, me.heard, true)), said = norm(hit || '').split(' ').filter(Boolean).length;
  if (first && said < (LV.min || 1) && !D.short) {      // 答到了但太短：鼓勵多說一點，只問一次，再說就過關
    D.short = true; showStarter();
    $('heard').textContent = '👂 我聽到：' + hit;
    $('tip').textContent = '👍 聽懂了！再多說一點點，' + LV.tip;
    play('audio/sys_more.mp3'); return;
  }
  if (hit) {
    D.answered = true; ding(true); if (DOOR) document.querySelector('#panel .ch').hidden = true;
    const j = t.choices.findIndex(c => c[2]), c = t.choices[j], src = `audio/${st.id}_t${i}_c${j}.mp3`;
    $('tip').textContent = ['太棒了！Great job!', '說得好！Well done!', '聽懂了！You did it!'][i % 3];
    $('spk').innerHTML = `<div class="heard" id="heard"></div><div class="model">${c[0]}<small>${c[1]}<br>${LV.min ? '參考說法' : '完整的說法'}${t.modelNote || ''}，想跟著說也可以</small></div><div class="row"><button class="ico" id="hearM">🔊 再聽一次</button></div>`;
    $('heard').textContent = '👂 我聽到：' + hit;
    $('hearM').onclick = () => { talk.manual = i; play(src); };                         // 想多聽幾次：停止自動往前，自己按
    $('nextB').hidden = false; $('nextB').onclick = advance;
    play('audio/sys_great.mp3').then(() => same() && play(src).then(() => setTimeout(() => { if (same() && talk.manual !== i && document.visibilityState === 'visible' && (player.paused || player.ended)) advance(); }, 1500)));
    return;
  }
  if (jLock() && jErr(me.err)) { $('tip').textContent = jErr(me.err); return; }
  if (/^(audio-capture|start)$/.test(me.err)) return showChoices('🎤 麥克風暫時不能用，這題先用選的，下一題再試。');
  if (/not-allowed|language-not-supported/.test(me.err)) {
    srOff = '🎤 不能使用麥克風，先用選的。要用說的，請允許麥克風再重開網頁。'; return showChoices(srOff);
  }
  if (me.err === 'network') return showChoices('📶 語音辨識連不上網路，這題先用選的。');
  const got = me.heard[0];
  $('heard').textContent = got ? '👂 我聽到：' + got : '';
  if (jLock() && D.tries >= 1) { D.tries++; return model(); }      // 說不出來：念一句給他聽，請他跟著說
  if (++D.tries >= 2) { play('audio/sys_pick.mp3'); return showChoices('你很勇敢！沒關係，選一個你想說的。'); }
  showStarter();
  $('tip').textContent = got ? '很勇敢！再聽一次，再說說看。' : '我沒聽清楚，再說一次好嗎？';
  play(got ? 'audio/sys_tryagain.mp3' : 'audio/sys_unclear.mp3').then(() => same() && !sr && !D.answered && !$('spk').hidden && play(`audio/${st.id}_t${i}_npc.mp3`));
}
function showStarter() { $('starter').textContent = D.st.turns[D.i].start || ''; }
function help() {
  stopListen();
  if (!$('starter').textContent) { showStarter(); $('tip').textContent = '💡 ' + D.st.turns[D.i].hint; }
  else showChoices('選一個你想說的，再跟著說。');
}
function showChoices(msg) { stopListen(); $('spk').hidden = true; document.querySelector('#panel .ch').hidden = false; $('tip').textContent = msg; }
/* 錄音跟讀：離線可用，只在這台裝置播放，不上傳 */
function setupRec() {
  const b = $('recB');
  if (!navigator.mediaDevices || !window.MediaRecorder) { b.hidden = true; return; }
  b.onclick = async () => {
    if (rec) { if (rec.mr) endRec(rec, true); return; }     // 麥克風還在準備時再按不理會
    player.pause();
    const me = rec = { on: true }, chunks = [], talk = D;
    b.textContent = '⏳ 準備麥克風'; $('panel').classList.add('recording');
    me.timer = setTimeout(() => endRec(me, false), 15000);      // 權限視窗一直沒人按：不要永遠等
    try {
      me.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!me.on) return me.stream.getTracks().forEach(t => t.stop());   // 等權限時已換題或關閉
      me.mr = new MediaRecorder(me.stream);
      me.mr.ondataavailable = e => chunks.push(e.data);
      me.mr.onstop = () => {
        if (!me.keep) return;                                // 換題或關閉：丟掉，不播
        if (D !== talk || !b.isConnected || rec) return;     // 對話已關閉或換題
        if (recUrl) URL.revokeObjectURL(recUrl);
        const url = recUrl = URL.createObjectURL(new Blob(chunks, { type: me.mr.mimeType || (chunks[0] && chunks[0].type) || '' }));
        const p = $('playMe'); p.hidden = false; p.onclick = () => play(url); play(url);
      };
      me.mr.start(); b.classList.add('live'); b.textContent = '⏹ 說完按這裡';
      clearTimeout(me.timer); me.timer = setTimeout(() => endRec(me, true), 6000);
    } catch (e) {
      if (!me.on) return;
      endRec(me, false); b.hidden = true;
      $('tip').textContent = '🎤 沒有麥克風可以用，可以先用聽的練習。';
    }
  };
}
function endRec(me, keep) {
  if (!me.on) return;
  me.on = false; me.keep = keep; clearTimeout(me.timer);
  if (rec === me) rec = null;
  if (me.mr && me.mr.state !== 'inactive') me.mr.stop();
  if (me.stream) me.stream.getTracks().forEach(t => t.stop());
  $('panel').classList.remove('recording');
  const b = $('recB'); if (b) { b.classList.remove('live'); b.textContent = '🎤 再說一次'; }
}
function stopRec() { if (rec) endRec(rec, false); }          // 換題、關閉用：不保留
function finishTalk() {
  const st = D.st, sv = lvSave(LV.id);
  const stars = D.miss === 0 ? 3 : D.miss <= 2 ? 2 : 1;
  const first = !sv.done[st.id];
  sv.done[st.id] = Math.max(sv.done[st.id] || 0, stars); persist(); updHud();
  const n = Object.keys(sv.done).length, sprite = CHAR.sprites[(n - 1) % CHAR.sprites.length];
  $('panel').innerHTML = `<div class="result">
    <div style="font-size:20px;font-weight:700">${st.emoji} ${st.name_zh} 完成！</div>
    <div class="stars">${'🌟'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    ${first ? `<img src="${sprite}" alt=""><p>一隻花精靈加入你的隊伍了！<br><small>A flower sprite joined your team!</small></p>` : `<p>再練一次，更熟了！</p>`}
    ${jAfter(st)}</div>`;
  ding(true); jAfterOn(st);
}
function closeTalk() { stopRec(); stopListen(); player.pause(); $('dlg').classList.remove('on'); D = null; }

/* ---------- 按鈕 ---------- */
document.querySelectorAll('#modeBox [data-m]').forEach(b => b.onclick = () => setMode(b.dataset.m));

/* ---------- 離線教材狀態 ---------- */
async function setupOffline() {
  const el = $('offline'), sw = navigator.serviceWorker;
  if (!sw || location.protocol === 'file:') { el.textContent = '📶 這個瀏覽器不能存離線教材，請連著網路使用。'; return; }
  let failed = false;
  const fail = () => {
    if (failed) return; failed = true;                         // 同一次下載只算一次
    const n = setupOffline.n = (setupOffline.n || 0) + 1;
    el.innerHTML = (n > 1 ? `⚠️ 還是沒有下載成功（試了 ${n} 次）。連著網路就能玩，不用等它。想下載請換 Wi-Fi，或清出一點手機空間。` : '⚠️ 離線教材沒有下載成功。連著網路還是可以玩！') + ' <button class="ico" id="offRetry">🔁 重新下載</button>';
    $('offRetry').onclick = () => { el.textContent = '⏳ 重新下載中，請稍等…'; setTimeout(setupOffline, 400); };
  };
  const ready = () => { setupOffline.n = 0; el.textContent = '✅ 離線教材已準備好，沒有網路也能用。'; };
  // 更新提示放在首頁最上面。按下當時才找最新的一版
  const offerUpdate = w => {
    ready(); J.upd = w; if (DOOR) return doorUpd();      // 門口版沒有人按：等到沒人玩時自己換新版
    document.querySelectorAll('.updbar').forEach(b => {
      b.hidden = false; b.disabled = false; b.innerHTML = '<b>🆕 有新版！按這裡更新</b><small>New version. Tap to update.　金幣和進度都會保留</small>';
      b.onclick = async () => {
        document.querySelectorAll('.updbar').forEach(x => { x.disabled = true; x.innerHTML = '<b>⏳ 更新中…</b>'; });
        const r = await sw.getRegistration().catch(() => null); ((r && r.waiting) || w).postMessage('update');
        setTimeout(() => location.reload(), 6000);      // 萬一沒有自動換，重新開一次
      };
    });
  };
  if (sw.controller && !setupOffline.on) { setupOffline.on = true; sw.addEventListener('controllerchange', () => location.reload(), { once: true }); }   // 任一分頁按更新，所有分頁一起換新版
  try {
    const reg = await sw.register('sw.js');
    const watch = w => {
      if (!reg.active) el.textContent = '⏳ 正在下載離線教材，請先不要關掉網路…';
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && reg.active) offerUpdate(w);
        else if (w.state === 'activated') ready();
        else if (w.state === 'redundant' && !reg.active) fail();
      });
    };
    if (reg.active) ready();
    if (reg.waiting && reg.active) offerUpdate(reg.waiting);
    if (reg.installing) watch(reg.installing);
    reg.addEventListener('updatefound', () => { if (reg.installing) watch(reg.installing); });
    if (!setupOffline.chk) {                              // App 一直開著：切回來、重新連上網路時，檢查有沒有新版（最多 1 分鐘一次）
      setupOffline.chk = true; let last = Date.now();
      const check = () => { if (document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - last < 60000) return; last = Date.now(); reg.update().catch(() => {}); };
      document.addEventListener('visibilitychange', check); addEventListener('online', check); addEventListener('pageshow', check); if (DOOR) setInterval(check, 1800000);
    }
  } catch (e) {
    const g = await sw.getRegistration().catch(() => null); if (g && g.active) ready(); else fail();
  }
}

/* 回門口的「單字擂台賽」首頁：先確定連得到再換頁，斷線時留在這裡（這邊離線也能玩） */
async function toArena() {
  if (toArena.on) return true; toArena.on = true;
  const n = toArena.tap;
  try { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000), r = await fetch(ARENA, { cache: 'no-store', signal: c.signal }); clearTimeout(t); if (!r.ok) throw Error(r.status); }
  catch (e) { toArena.on = false; return false; }
  if (n !== toArena.tap) { toArena.on = false; return true; }      // 等待時又有人碰畫面＝還要玩，不切走
  setTimeout(() => { toArena.on = false; }, 6000); location.href = ARENA; return true;
}

toArena.tap = 0;
if (ARENA) {
  addEventListener('pointerdown', () => { toArena.tap++; }, true);
  toArena.boot = setInterval(toArena, 60000);      // 載入卡住（一直空白）也會回去；順利開始後由 journey.js 接手
}

/* ---------- 開始 ---------- */
(async function init() {
  loadSave();
  try { DATA = await (await fetch('levels.json', { cache: 'no-cache' })).json(); if (!DATA.levels) throw Error('levels'); }
  catch (e) {                                                  // 第一次開就斷線：不要一片空白
    $('pick').classList.add('on'); $('pickList').innerHTML = '<p style="font-size:20px;line-height:1.7">📶 教材沒有載入成功。<br>請連上網路，再按下面的按鈕。</p><button class="big" id="reB">🔁 重新載入</button>';
    $('reB').onclick = () => location.reload(); if (ARENA) { $('swap').hidden = false; $('swap').onclick = toArena; } return;
  }
  if (document.readyState === 'loading') await new Promise(r => addEventListener('DOMContentLoaded', r, { once: true }));      // 後面的程式檔（journey.js 等）都載入了才開始
  await Promise.all([CHAR.hero.img, CHAR.buddy.img, ...CHAR.sprites, ...new Set(DATA.levels.flatMap(l => l.stations.map(st => CHAR.npc(st))))].map(loadImg));
  if (DOOR) doorStart(); else jHome();
  setupOffline();
})();
// 除錯用：window.__wt.step(10) 當作走了 10 步
window.__wt = { step(n = 1) { realStep(n); }, state: () => S };
