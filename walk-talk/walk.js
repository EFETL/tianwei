'use strict';
/* 邊走邊玩：走路（手機計步）→ 到站 → 安全視窗 → 那一站的變變變和聊天（journey.js）→ 走到下一站
 * 走路時只計步、不出題。計步和口袋模式用 app.js 的 Ped／Pocket；Tour 物件宣告在 app.js。
 * Safe 安全視窗：'go' 出發前、'stop' 到站開口前、'moving' 玩到一半發現還在走
 */
const SAFE = {
  go: { t: '出發前，先看一看', e: 'Look around. Is it safe?', a: 'sys_safe_go', b: '✅ 這裡很安全，出發！', c: '先不要走',
    li: ['🚸 白天在操場、公園或人行道走，不走馬路', '🧑‍🏫 先告訴老師或爸媽，最好有大人陪', '👀 眼睛看前面，手機放下或放口袋'] },
  stop: { t: '到了！先停下來', e: 'Stop. Look around.', a: 'sys_safe_stop', b: '✅ 我停好了，很安全', c: '等一下再玩',
    li: ['🛑 兩隻腳站好，不要邊走邊玩', '↔️ 站到旁邊，不要擋到別人', '👀 看看四周，沒有車子、沒有樓梯'] },
  moving: { t: '你好像還在走路喔', e: 'Please stop first.', a: 'sys_safe_moving', b: '✅ 我停好了，很安全', c: '',
    li: ['🛑 先停下來，再說英文', '👀 看看四周安不安全'] } };
const Safe = { on: false, kind: '', t: 0 };
function safeAsk(kind, yes, no) {
  const s = SAFE[kind], el = $('safe'), stop = kind !== 'go';
  Object.assign(Safe, { on: true, kind }); clearInterval(Safe.t);
  el.innerHTML = `<div class="sfc" role="alertdialog" aria-modal="true" aria-labelledby="sfT"><h2 id="sfT">${s.t}</h2><p class="en">${s.e}</p><ul>${s.li.map(x => `<li>${x}</li>`).join('')}</ul>
    <button class="big" id="sfY">${s.b}</button>${s.c ? `<button class="ico" id="sfN">${s.c}</button>` : ''}</div>`;
  el.classList.add('on'); play(`audio/${s.a}.mp3`);
  const y = $('sfY'), t0 = performance.now();
  const upd = () => {                                    // 到站：真的站好 2 秒，按鈕才會亮
    const wait = stop && (performance.now() - t0 < 2000 || performance.now() - Ped.lastMove < 2000);
    y.disabled = wait; y.textContent = wait ? '🛑 先站好…' : s.b;
  };
  upd(); if (stop) Safe.t = setInterval(upd, 300);
  y.onclick = () => { if (y.disabled) return; safeClose(); yes(); };
  if (s.c) $('sfN').onclick = () => { safeClose(); player.pause(); if (no) no(); };
  y.focus({ preventScroll: true });
}
function safeClose() { clearInterval(Safe.t); Safe.on = false; $('safe').classList.remove('on'); }

/* ---------- 走路畫面 ---------- */
const T_NEED = [40, 100, 200], today = () => new Date().toLocaleDateString('sv');
function tSave() {
  const t = save.tour = save.tour || { got: 0, need: 40, laps: 0, lap: 0, total: 0 };
  if (t.day !== today()) Object.assign(t, { day: today(), n: 0 }); return t;
}
const tLeft = () => Math.max(0, tSave().need - tSave().got);
function openTour() {                    // 走到 J.sid 那一站
  const t = tSave(); if (t.sid !== J.sid) { t.sid = J.sid; t.got = 0; }
  safeAsk('go', () => {
    Tour.on = true; Tour.phase = 'walk'; Tour.msg = null; $('home').classList.remove('on'); $('map').classList.remove('on'); $('tour').classList.add('on');
    play('audio/sys_go_real.mp3'); startPed(); tDraw(); if (!tLeft()) tArrive();       // startPed 一定要在點擊當下叫（iPhone 要求）
  });
}
function leaveTour() { Tour.on = false; if (Safe.on) safeClose(); if (Pocket.on) closePocket(); stopPed(); player.pause(); $('tour').classList.remove('on'); jHome(); }
function tDraw() {
  const t = tSave(), at = HUB.indexOf(J.sid), i = hubInfo(J.sid), left = tLeft(), ok = Ped.on && !Tour.msg;
  $('tourIn').style.backgroundImage = `url(${i.bg})`;
  $('tourBody').innerHTML = `<p class="tn">${HUB.map((s, k) => `<i class="${k < at ? 'ok' : k === at ? 'on' : ''}">${k + 1}</i>`).join('')}</p>
    <div class="tw"><img src="${nSrc(J.sid, 'stand')}" alt=""><img class="me ${left ? '' : 'in'}" src="img/buddy.webp" alt="" style="left:${4 + (1 - left / t.need) * 48}%"></div>
    <h2>${left ? `再走 <b>${left}</b> 步` : '到了！'}</h2><p>${left ? '→ ' : ''}${i.zh}・${i.title}</p>
    <div class="rb"><i style="width:${(1 - left / t.need) * 100}%"></i></div>
    <p class="td">👣 今天走了 <b>${t.n}</b> 步${t.laps ? `　🏅 走完 ${t.laps} 圈` : ''}${cFull() ? '<br>🌟 今天的走路金幣存滿囉！' : ''}</p>
    ${Tour.msg ? `<p class="tmsg">⚠️ ${Tour.msg === 'denied' ? Tour.deny > 1 ? '還是沒有拿到權限。iPhone 通常要把這個網頁（或 App）整個關掉再打開，才會再問一次。現在想玩，就按「不走路，直接玩」。' : '沒有拿到「動作與方向」權限，所以不能計步。按「再問我一次」，然後按「允許」。' : '這台裝置不能計步（請用手機）。按「不走路，直接玩」就可以玩。'}</p>` : ''}
    ${left ? `${ok && Ped.got ? '<button class="big" id="tPk">🌙 放進口袋走</button>' : ''}${Tour.msg === 'denied' && !(Tour.deny > 1) ? '<button class="big" id="tRe">🔁 再問我一次</button>' : ''}<p class="tip">👀 眼睛看前面，到了會叫你</p>` : '<button class="big" id="tGo">🎤 開始玩</button>'}
    <button class="${Tour.msg ? 'big' : 'ico'}" id="tSkip">🪑 ${Tour.msg ? '不走路，直接玩' : '這一站不走路，直接玩'}</button>
    <div class="tset" ${left ? '' : 'hidden'}>每站走幾步？ ${T_NEED.map(n => `<button class="ico ${n === t.need ? 'sel' : ''}" data-n="${n}">${n}</button>`).join('')}</div>`;
  if (Tour.phase === 'rest') tRest();                          // 「先不要走」之後重畫，「繼續走」還要在
  const on = (id, f) => { if ($(id)) $(id).onclick = f; };
  if (Tour.phase !== 'rest') on('tPk', openPocket); on('tGo', tArrive); on('tRe', () => { Tour.msg = null; stopPed(); startPed(); tDraw(); }); on('tSkip', () => { const sid = J.sid; if (Tour.msg) { save.mode = 'screen'; persist(); toast('已改成「螢幕上走」，回首頁可以改回來'); } leaveTour(); jPlay(sid); });
  $('tourBody').querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const t = tSave(); t.need = +b.dataset.n; t.got = Math.min(t.got, t.need - 1); persist(); tDraw(); });
}
function tStep(n) {
  if (Tour.phase !== 'walk') return;
  const t = tSave(); if (!tLeft()) return;
  t.got += n; t.n += n; t.total += n; t.lap += n; persist(); coinStep(n);
  if (tLeft()) { tDraw(); updPocket(); return; }
  try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch (e) {}
  tDraw(); if (Pocket.on) { updPocket(); pocketArrive(); } else tArrive();
}
function tArrive() { if (Safe.on || !Tour.on) return; Tour.phase = 'arrive'; safeAsk('stop', () => { Tour.phase = 'play'; Ped.run2 = 0; $('tour').classList.remove('on'); jPlay(J.sid); }, tDraw); }
// 玩到一半按返回：回到走路畫面，還停在這一站
function tBack() { $('tour').classList.add('on'); Tour.phase = 'arrive'; tDraw(); }
// 這一站玩完、聊完了：走去 J.sid；lap＝剛走完一圈
function tNext(lap) {
  $('map').classList.remove('on'); $('tour').classList.add('on'); const t = tSave(); t.sid = J.sid; t.got = 0;
  if (lap) { const n = t.lap; t.lap = 0; t.laps++; persist(); Tour.phase = 'done'; return tDone(n); }
  persist(); safeAsk('go', tWalk, () => { Tour.phase = 'rest'; tDraw(); tRest(); });
}
function tWalk() { Tour.phase = 'walk'; startPed(); play('audio/sys_go_real.mp3'); tDraw(); }
function tRest() { const b = $('tPk') || document.createElement('button'); b.id = 'tPk'; b.className = 'big'; b.textContent = '👟 繼續走'; b.onclick = () => safeAsk('go', tWalk, () => { tDraw(); tRest(); }); if (!b.isConnected) $('tourBody').querySelector('.rb').after(b); }
function tDone(n) {
  $('tourBody').innerHTML = `<div class="tw win">${HUB.map(s => `<img src="${nSrc(s, { s2: 'dance', s3: 'wow' }[s] || 'cheer')}" alt="">`).join('')}</div><h2>🎉 走完一圈了！</h2><p>You did it! 這一圈走了 <b>${n}</b> 步</p><p class="td">👣 今天走了 <b>${tSave().n}</b> 步</p><p class="tip">💧 休息一下，喝口水</p>
    <button class="big" id="tAgain">👟 再走一圈</button> <button class="ico" id="tHome">回首頁</button>`;
  play('audio/sys_great.mp3'); $('tAgain').onclick = () => safeAsk('go', tWalk); $('tHome').onclick = leaveTour;
}
// 玩的時候還一直在走（連續 8 步）→ 請他先停下來
function tMoving() { if (Safe.on || !$('garden').classList.contains('on')) return; gStop(); Ped.run2 = 0; safeAsk('moving', () => { Ped.run2 = 0; }); }
$('tourBack').onclick = leaveTour;
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Tour.on && Tour.phase === 'walk' && !Pocket.on && !Safe.on) tDraw(); });
