'use strict';
/* 田尾散步說英語 Walk & Talk in Tianwei
 * 整合：花精靈（走路、跟隨隊伍）＋ 彭彭企鵝（陪你聊天的小幫手）
 * 完全離線：對話腳本在 levels.json，語音是微軟 Edge TTS 預錄的 mp3（tools/make_audio.py）。
 * 角色還沒定名 → 改下面 CHAR 就能整套換人。
 */
const CHAR = {
  hero:  { img: 'img/hero.png',  name: '小旅人', h: 74 },          // 玩家
  buddy: { img: 'img/buddy.webp', name: '小幫手', h: 62 },          // 陪伴角色（暫用彭彭圖）
  sprites: ['img/sunflower.png', 'img/rose.png', 'img/orchid.png'] // 每完成一站加入一隻
};
const WORLD = { w: 1200, h: 2300 };
const START = { x: 600, y: 2160 };
const SPEED = 230;            // 每秒幾像素
const PX_PER_STEP = 28;       // 換算「步數」
const SAVE_KEY = 'walktalk-v1';
const REAL_STEPS = 40;        // 真的走路模式：每站預設要走幾步（levels.json 的 realSteps 可改）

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
function lvSave(id) { const v = save.levels[id] = save.levels[id] || { done: {}, words: {}, steps: 0, pos: null }; v.real = v.real || {}; return v; }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

function loadImg(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; IMG[src] = i; }); }

/* ---------- 聲音 ---------- */
const player = new Audio();
function play(src) {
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
    ? '👟 拿著手機真的走路，小旅人才會前進；每站要走一段路才到得了。<br><b>⚠️ 請和大人一起，在安全的地方走（校園、公園、人行道）；走路時看前面，到站「叮」一聲再停下來看手機。</b>'
    : '📱 點地圖或按「下一站」，小旅人就會走過去。在家、在教室都能玩。';
}
function renderHome() {
  renderMode();
  const box = $('levels'); box.innerHTML = '';
  DATA.levels.forEach(lv => {
    const b = document.createElement('button');
    b.className = 'lv' + (lv.open ? '' : ' soon');
    const n = lv.stations.length, d = Object.keys(lvSave(lv.id).done).length;
    b.innerHTML = `<span class="tag">${lv.open ? (d >= n && n ? '完成 ✓' : '開放') : '即將推出'}</span>
      <b>${lv.name_zh}</b><span>${lv.name_en}<br>${lv.grade_zh}${n ? `・${n} 站` : ''}</span>
      ${lv.open ? `<div class="bar"><i style="width:${n ? d / n * 100 : 0}%"></i></div>` : ''}`;
    b.onclick = () => lv.open ? openLevel(lv) : toast('這一級還在準備中，先玩「國小基礎」喔！');
    box.appendChild(b);
  });
}

/* ---------- 進入關卡 ---------- */
function openLevel(lv) {
  if (isReal()) startPed();          // 一定要在點擊當下呼叫（iPhone 要求）
  LV = lv;
  const sv = lvSave(lv.id);
  const p = sv.pos || START;
  S = {
    hero: { x: p.x, y: p.y, face: 1, walk: 0 },
    target: null, path: [],
    trail: [], followers: [],
    words: [], near: null, dist: 0
  };
  // 路上的單字：放在「上一站 → 這一站」之間
  let prev = START;
  lv.stations.forEach(st => {
    st.words.forEach((w, j) => {
      const t = (j + 1) / (st.words.length + 1);
      const side = j % 2 ? 26 : -26;
      S.words.push({ en: w[0], zh: w[1], st: st.id, x: prev.x + (st.x - prev.x) * t + side, y: prev.y + (st.y - prev.y) * t, got: !!sv.words[w[0]] });
    });
    prev = st;
  });
  for (let i = 0; i < 60; i++) S.trail.push({ x: S.hero.x, y: Math.min(WORLD.h - 10, S.hero.y + i * 6) });
  buildBg();
  $('home').classList.remove('on'); $('map').classList.add('on');
  resize(); updHud(); checkNear();
  const vw = view.w / view.scale, vh = view.h / view.scale;
  cam.x = Math.max(0, Math.min(WORLD.w - vw, S.hero.x - vw / 2)); cam.y = Math.max(0, Math.min(WORLD.h - vh, S.hero.y - vh * 0.55));
  const nx = nextStation();
  toast(nx ? `往 ${nx.emoji} ${nx.name_zh} 出發吧！` : '全部完成了！可以再回去任何一站練習。');
  applyMode();
  if (!running) { running = true; requestAnimationFrame(loop); }
}
function nextStation() { return LV.stations.find(s => !lvSave(LV.id).done[s.id]); }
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
  const pts = [START, ...LV.stations];
  [['#d9c9a3', 58], ['#efe3c2', 46]].forEach(([c, w]) => {
    g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath();
    pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke();
  });
  g.setLineDash([10, 14]); g.strokeStyle = '#c8b27f'; g.lineWidth = 3; g.beginPath();
  pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); g.setLineDash([]);
  // 之後關卡才開放的地點（示意）
  [['🏛️', '鄉公所', 'Township Office', 1000, 2000], ['📮', '郵局', 'Post Office', 160, 2080], ['🚲', '自行車道', 'Bike Path', 160, 760]].forEach(([e, zh, en, x, y]) => {
    g.globalAlpha = .55; g.font = '40px sans-serif'; g.textAlign = 'center'; g.fillText(e, x, y);
    g.font = '600 15px sans-serif'; g.fillStyle = '#3d4f43'; g.fillText(zh + ' ' + en, x, y + 26);
    g.font = '13px sans-serif'; g.fillText('下一級開放', x, y + 44); g.globalAlpha = 1;
  });
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* ---------- 移動 ---------- */
const keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = 1; });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = 0; });
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const wx = cam.x + (e.clientX - r.left) / view.scale, wy = cam.y + (e.clientY - r.top) / view.scale;
  // 點到站點就直接走到站點旁
  const st = LV.stations.find(s => Math.hypot(s.x - wx, s.y - wy) < 60);
  if (isReal()) {   // 真的走路模式：只能點「已完成」的站回去複習，新的站要用腳走
    if (st && lvSave(LV.id).done[st.id]) S.path = [{ x: st.x, y: st.y + 70 }];
    else toast('👟 真的走路模式：拿著手機走路，小旅人就會往前走！');
    return;
  }
  S.path = [st ? { x: st.x, y: st.y + 70 } : { x: wx, y: wy }];
});
function walkToNext() {
  const nx = nextStation();
  if (!nx) return toast('全部完成！點任何一站都能再練一次。');
  // 沿著路線走：先回到路上，再一站一站走
  const i = LV.stations.indexOf(nx);
  const prev = i ? LV.stations[i - 1] : START;
  S.path = [{ x: prev.x, y: prev.y + (i ? 70 : 0) }, { x: nx.x, y: nx.y + 70 }];
}
function update(dt) {
  const h = S.hero;
  let vx = 0, vy = 0;
  if (!isReal()) {
    vx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
    vy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
  }
  if (vx || vy) S.path = [];
  else if (S.path.length) {
    const t = S.path[0], dx = t.x - h.x, dy = t.y - h.y, d = Math.hypot(dx, dy);
    if (d < 6) S.path.shift(); else { vx = dx / d; vy = dy / d; }
  }
  const m = Math.hypot(vx, vy);
  if (m) {
    const step = SPEED * dt;
    h.x = Math.max(30, Math.min(WORLD.w - 30, h.x + vx / m * step));
    h.y = Math.max(60, Math.min(WORLD.h - 20, h.y + vy / m * step));
    if (vx) h.face = vx > 0 ? 1 : -1;
    h.walk += dt * 10; S.dist += step;
    const sv = lvSave(LV.id);
    if (!isReal() && S.dist >= PX_PER_STEP) { sv.steps += Math.floor(S.dist / PX_PER_STEP); S.dist %= PX_PER_STEP; updHud(); }
    // 跟隨用的足跡
    const lt = S.trail[0];
    if (Math.hypot(lt.x - h.x, lt.y - h.y) > 6) { S.trail.unshift({ x: h.x, y: h.y }); S.trail.length = Math.min(S.trail.length, 400); }
    pickWords(); checkNear();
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
function checkNear() {
  let best = null;
  for (const st of LV.stations) if (Math.hypot(st.x - S.hero.x, st.y - S.hero.y) < 110) best = st;
  if (best !== S.near) {
    S.near = best;
    const b = $('talk');
    if (!best) b.hidden = true;
    else if (!unlocked(best)) { b.hidden = true; toast(`🔒 先完成上一站，才能來 ${best.name_zh} 喔！`); }
    else { b.hidden = false; b.textContent = `💬 ${best.npc_emoji} 說話 Talk`; persistPos(); }
  }
}
function persistPos() { lvSave(LV.id).pos = { x: S.hero.x, y: S.hero.y }; persist(); }

/* ---------- 繪圖 ---------- */
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  view.w = innerWidth; view.h = innerHeight;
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
  const sv = lvSave(LV.id), nx = nextStation();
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
    ctx.font = '34px sans-serif'; ctx.fillText(st.npc_emoji, st.x + 58, st.y + 22);
  }
  // 隊伍：花精靈在後、小幫手緊跟、玩家最前
  const h = S.hero, n = Object.keys(sv.done).length;
  const items = [];
  for (let i = n - 1; i >= 0; i--) items.push({ src: CHAR.sprites[i % CHAR.sprites.length], p: S.trail[Math.min(S.trail.length - 1, 19 + i * 7)], h: 44, k: i });
  items.push({ src: CHAR.buddy.img, p: S.trail[Math.min(S.trail.length - 1, 11)], h: CHAR.buddy.h, k: 99 });
  items.sort((a, b) => a.p.y - b.p.y);
  for (const it of items) { shadow(it.p.x, it.p.y, 16); drawImg(it.src, it.p.x, it.p.y, it.h, it.p.x > h.x, Math.abs(Math.sin(t / 160 + it.k)) * 4); }
  shadow(h.x, h.y, 20);
  drawImg(CHAR.hero.img, h.x, h.y, CHAR.hero.h, h.face < 0, S.path.length || keys.arrowup ? Math.abs(Math.sin(h.walk)) * 5 : 0);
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
const Ped = { on: false, got: false, base: 9.8, sm: 9.8, up: false, lastT: 0, pend: 0, checkT: 0 };
async function startPed() {
  wakeOn();
  if (Ped.on) return;
  if (typeof DeviceMotionEvent === 'undefined') return realMsg('nosensor');
  if (typeof DeviceMotionEvent.requestPermission === 'function') {   // iPhone／iPad
    try { if (await DeviceMotionEvent.requestPermission() !== 'granted') return realMsg('denied'); }
    catch (e) { return realMsg('denied'); }
  }
  addEventListener('devicemotion', onMotion); Ped.on = true;
  clearTimeout(Ped.checkT); Ped.checkT = setTimeout(() => { if (!Ped.got) realMsg('nosensor'); }, 3500);
}
function onMotion(e) {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  if (!Ped.got) { Ped.got = true; if (Ped.msg === 'nosensor') { Ped.msg = null; updReal(); } }
  const m = Math.hypot(a.x, a.y, a.z);
  Ped.base += (m - Ped.base) * 0.02;     // 慢慢跟著重力
  Ped.sm += (m - Ped.sm) * 0.35;         // 平滑一下
  const d = Ped.sm - Ped.base, now = performance.now();
  if (!Ped.up && d > 1.3 && now - Ped.lastT > 300) {
    Ped.up = true;
    if (now - Ped.lastT > 2000) Ped.pend = 1;            // 剛起步：先記著
    else { realStep(Ped.pend + 1); Ped.pend = 0; }
    Ped.lastT = now;
  } else if (Ped.up && d < 0.3) Ped.up = false;
}
function needSteps(st) { return st.realSteps || LV.realSteps || REAL_STEPS; }
function legOf(st) {
  const i = LV.stations.indexOf(st), prev = i ? LV.stations[i - 1] : START;
  return [{ x: prev.x, y: prev.y + (i ? 70 : 0) }, { x: st.x, y: st.y + 70 }];
}
function realStep(n = 1) {
  if (!isReal() || !LV || !$('map').classList.contains('on') || $('dlg').classList.contains('on')) return;
  const nx = nextStation(), sv = lvSave(LV.id);
  sv.steps += n;
  if (nx) {
    const need = needSteps(nx), had = sv.real[nx.id] || 0;
    const got = sv.real[nx.id] = Math.min(need, had + n);
    const [A, B] = legOf(nx), f = got / need;
    S.path = [{ x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f }];
    if (got >= need && had < need) {
      ding(true); try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch (e) {}
      toast(`🎉 到了！${nx.emoji} ${nx.name_zh}<br>先停下來，再按「說話」`, true);
    }
  }
  persist(); updHud(); updReal();
}
function updReal() {
  const bar = $('realBar'); if (!bar) return;
  if (!isReal() || !LV) { bar.hidden = true; return; }
  bar.hidden = false;
  const nx = nextStation();
  if (Ped.msg) return;
  if (!nx) { bar.innerHTML = '🎉 全部走完了！點地圖上已完成的站可以回去複習。'; return; }
  const need = needSteps(nx), got = lvSave(LV.id).real[nx.id] || 0;
  bar.innerHTML = got >= need
    ? `✅ 到了 ${nx.emoji} <b>${nx.name_zh}</b>，按「說話」開始練習`
    : `👟 再走 <b>${need - got}</b> 步 → ${nx.emoji} <b>${nx.name_zh}</b><div class="rb"><i style="width:${got / need * 100}%"></i></div>`;
}
function realMsg(kind) {
  Ped.msg = kind;
  const bar = $('realBar'); if (!bar) return;
  bar.hidden = false;
  const why = kind === 'denied' ? '沒有拿到「動作感應」權限，所以不能計步。' : '這台裝置偵測不到計步感應器（電腦沒有，請用手機或平板開）。';
  bar.innerHTML = `⚠️ ${why}<br><button class="ico" id="toScreen">📱 改成螢幕上走</button> <button class="ico" id="retryPed">🔁 再試一次</button>`;
  $('toScreen').onclick = () => { setMode('screen'); };
  $('retryPed').onclick = () => { Ped.msg = null; Ped.on = false; removeEventListener('devicemotion', onMotion); startPed(); updReal(); };
}
function setMode(m) {
  save.mode = m; persist(); Ped.msg = null;
  if (m === 'real') startPed(); else { wakeOff(); }
  renderMode(); if (LV && $('map').classList.contains('on')) applyMode();
}
function applyMode() {
  $('goNext').hidden = isReal();
  $('modePill').textContent = isReal() ? '👟' : '📱';
  $('modePill').title = isReal() ? '現在：真的走路（點一下改螢幕上走）' : '現在：螢幕上走（點一下改真的走路）';
  if (isReal()) {
    S.path = [];
    const nx = nextStation();   // 回到這一站目前走到的位置
    if (nx) { const sv = lvSave(LV.id), [A, B] = legOf(nx), f = (sv.real[nx.id] || 0) / needSteps(nx); if (!sv.pos) { S.hero.x = A.x + (B.x - A.x) * f; S.hero.y = A.y + (B.y - A.y) * f; } }
  }
  updReal();
}
let wake = null;
async function wakeOn() { try { if (navigator.wakeLock && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
function wakeOff() { try { wake && wake.release(); } catch (e) {} wake = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && isReal() && $('map').classList.contains('on')) wakeOn(); });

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
let D = null, rec = null, recUrl = null;
function startTalk(st) {
  D = { st, i: 0, miss: 0, zh: false };
  $('dlg').classList.add('on'); persistPos(); renderTurn();
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
function renderTurn() {
  const st = D.st, t = st.turns[D.i];
  const order = shuffle(t.choices.map((c, j) => ({ c, j })));
  const npcSrc = `audio/${st.id}_t${D.i}_npc.mp3`;
  $('panel').innerHTML = `
    <div class="top"><span style="font-size:30px">${st.emoji}</span>
      <div class="place">${st.name_zh}<small>${st.name_en}</small></div>
      <div class="dots">${st.turns.map((_, k) => `<i class="${k < D.i ? 'ok' : k === D.i ? 'on' : ''}"></i>`).join('')}</div>
      <button class="x" id="dx">✕</button></div>
    <div class="npc ${D.zh ? '' : 'zhoff'}" id="npcRow"><div class="face">${st.npc_emoji}</div>
      <div class="bub"><div class="who">${st.npc}</div><div class="en">${t.say}</div><div class="zh">${t.zh}</div>
        <div style="margin-top:6px"><button class="ico" id="again">🔊 再聽一次</button><button class="ico" id="zhB">中文</button></div></div></div>
    <div class="helper"><img src="${CHAR.buddy.img}" alt=""><div id="tip">${D.i === 0 ? `我是${CHAR.buddy.name}！聽聽看，選出最好的回答。` : '選出最好的回答吧！'}</div></div>
    <div class="ch">${order.map(o => `<div class="c" data-j="${o.j}"><button class="t">${o.c[0]}<small class="zhc" ${D.zh ? '' : 'hidden'}>${o.c[1]}</small></button><button class="p" aria-label="聽">🔊</button></div>`).join('')}</div>
    <div class="say" id="say">
      <button class="ico" id="hearMe">🔊 聽正確說法</button>
      <button class="ico rec" id="recB">🎤 跟著說</button>
      <button class="ico" id="playMe" hidden>▶️ 聽我自己</button>
    </div>
    <button class="big next" id="nextB" hidden>${D.i < st.turns.length - 1 ? '下一句 Next ➜' : '完成 Finish 🎉'}</button>`;
  $('dx').onclick = closeTalk;
  $('again').onclick = () => play(npcSrc);
  $('zhB').onclick = () => { D.zh = !D.zh; $('npcRow').classList.toggle('zhoff', !D.zh); document.querySelectorAll('.zhc').forEach(e => e.hidden = !D.zh); };
  document.querySelectorAll('.c').forEach(el => {
    const j = +el.dataset.j, src = `audio/${st.id}_t${D.i}_c${j}.mp3`;
    el.querySelector('.p').onclick = () => play(src);
    el.querySelector('.t').onclick = () => choose(el, j, src);
  });
  play(npcSrc);
}
function choose(el, j, src) {
  if (D.answered) return;
  const t = D.st.turns[D.i];
  if (t.choices[j][2]) {
    D.answered = true; el.classList.add('right'); ding(true);
    $('tip').textContent = ['答對了！Great!', '好棒！Good job!', '沒錯！You got it!'][D.i % 3] + ' 也試著說說看。';
    document.querySelectorAll('.c').forEach(c => { if (c !== el) c.style.opacity = .4; });
    play(src).then(() => {});
    $('say').classList.add('on'); $('nextB').hidden = false;
    $('hearMe').onclick = () => play(src);
    setupRec();
    $('nextB').onclick = () => { D.answered = false; stopRec(); if (++D.i < D.st.turns.length) renderTurn(); else finishTalk(); };
  } else {
    D.miss++; el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong'); ding(false);
    $('tip').textContent = '💡 ' + t.hint;
  }
}
/* 錄音跟讀：離線可用，只在這台裝置播放，不上傳 */
function setupRec() {
  const b = $('recB');
  if (!navigator.mediaDevices || !window.MediaRecorder) { b.hidden = true; return; }
  b.onclick = async () => {
    if (rec && rec.state === 'recording') return stopRec();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (recUrl) URL.revokeObjectURL(recUrl);
        recUrl = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }));
        const p = $('playMe'); if (p) { p.hidden = false; p.onclick = () => play(recUrl); play(recUrl); }
        const rb = $('recB'); if (rb) { rb.classList.remove('live'); rb.textContent = '🎤 再說一次'; }
      };
      rec.start(); b.classList.add('live'); b.textContent = '⏹ 說完按這裡';
      setTimeout(() => stopRec(), 6000);
    } catch (e) { toast('沒有麥克風權限，可以先用聽的練習。'); b.hidden = true; }
  };
}
function stopRec() { if (rec && rec.state === 'recording') rec.stop(); }
function finishTalk() {
  const st = D.st, sv = lvSave(LV.id);
  const stars = D.miss === 0 ? 3 : D.miss <= 2 ? 2 : 1;
  const first = !sv.done[st.id];
  sv.done[st.id] = Math.max(sv.done[st.id] || 0, stars); persist(); updHud();
  const n = Object.keys(sv.done).length, sprite = CHAR.sprites[(n - 1) % CHAR.sprites.length];
  const nx = nextStation();
  $('panel').innerHTML = `<div class="result">
    <div style="font-size:20px;font-weight:700">${st.emoji} ${st.name_zh} 完成！</div>
    <div class="stars">${'🌟'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    ${first ? `<img src="${sprite}" alt=""><p>一隻花精靈加入你的隊伍了！<br><small>A flower sprite joined your team!</small></p>` : `<p>再練一次，更熟了！</p>`}
    <p>${nx ? `下一站：${nx.emoji} <b>${nx.name_zh}</b> ${nx.name_en}` : '🎉 國小基礎全部完成！'}</p>
    <button class="big" id="again2">🔁 再練一次</button><button class="big alt" id="go2">${nx ? (isReal() ? `👟 出發！走 ${needSteps(nx)} 步` : '➜ 走去下一站') : '回地圖'}</button></div>`;
  ding(true);
  $('again2').onclick = () => startTalk(st);
  $('go2').onclick = () => { closeTalk(); if (nx && !isReal()) walkToNext(); updReal(); };
}
function closeTalk() { stopRec(); player.pause(); $('dlg').classList.remove('on'); D = null; S.near = null; checkNear(); updReal(); }

/* ---------- 按鈕 ---------- */
$('talk').onclick = () => { if (S.near && unlocked(S.near)) startTalk(S.near); };
$('goNext').onclick = walkToNext;
$('back').onclick = () => { persistPos(); wakeOff(); $('map').classList.remove('on'); $('home').classList.add('on'); renderHome(); };
$('modePill').onclick = () => { setMode(isReal() ? 'screen' : 'real'); toast(isReal() ? '👟 改成真的走路：拿著手機走就會前進' : '📱 改成螢幕上走：點地圖或按下一站'); };
document.querySelectorAll('#modeBox [data-m]').forEach(b => b.onclick = () => setMode(b.dataset.m));

/* ---------- 開始 ---------- */
(async function init() {
  loadSave();
  DATA = await (await fetch('levels.json')).json();
  await Promise.all([CHAR.hero.img, CHAR.buddy.img, ...CHAR.sprites].map(loadImg));
  renderHome();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
// 除錯用：window.__wt.go('s3') 瞬移到某站
window.__wt = { step(n = 1) { realStep(n); }, go(id) { const s = LV.stations.find(x => x.id === id); S.hero.x = s.x; S.hero.y = s.y + 70; S.trail.forEach(p => { p.x = S.hero.x; p.y = S.hero.y; }); checkNear(); }, state: () => S };
