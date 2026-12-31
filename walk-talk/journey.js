'use strict';
/* 一條路玩到底：選一次年級 → 開始玩 → 每站「說英文，變變變」→ 和站上的人聊天 → 花精靈、金幣 → 走到下一站
 * 畫面：#pick 選年級、#home 首頁、#garden 變變變、#map＋#dlg 聊天、#tour 真的走路
 * 門口版（網址加 ?door）：不走路、沒有金幣，六站都能選；換人就從選年級開始，60 秒沒人碰自動重來
 */
const HUB = ['s1', 's2', 's3', 's4', 's5', 's6'];
const J = { sid: 's1', run: 0, upd: null };
const jLv = () => DATA.levels.find(l => l.id === save.lv);
const jSt = sid => jLv().stations[HUB.indexOf(sid)];
const jDone = sid => !!lvSave(save.lv).done[jSt(sid).id];                  // 聊完了
const jPlayed = sid => !!lvSave(save.lv).play[sid];                        // 變變變玩過了
const jCanSkip = sid => jPlayed(sid) && jDone(sid);                        // 整站完成過，才可以跳過變變變
const jNext = () => HUB.find(s => !jDone(s)) || HUB[lvSave(save.lv).at || 0];
const jOpen = sid => DOOR || jDone(sid) || sid === jNext();

/* ---------- 選年級、首頁 ---------- */
const PICK = { e1: 'yellow', e2: 'orange', j1: 'pink', hs: 'purple', ad: 'blue' };
function jPick() {
  ['home', 'coin'].forEach(s => $(s).classList.remove('on')); $('pick').classList.add('on');
  const list = DOOR ? DATA.levels.flatMap(l => l.id === 'e1' ? J_E1.map(x => ({ ...l, ...x })) : [l]) : DATA.levels;
  $('pickList').innerHTML = list.map(l => `<button data-l="${l.id}" ${l.touch ? 'data-t="1"' : ''}><img src="img/g_sprite_${l.pal || PICK[l.id]}.webp" alt=""><span><b>${l.name_zh}</b><small>${l.name_en}</small></span></button>`).join('');
  $('pickList').querySelectorAll('button').forEach(b => b.onclick = () => { save.lv = b.dataset.l; save.touch = b.dataset.t ? 1 : 0; persist(); $('pick').classList.remove('on'); jHome(); });
}
function jHome() {
  if (!jLv()) return jPick();
  $('home').classList.add('on'); $('home').scrollTop = 0; renderMode(); coinDraw();
  const lv = jLv(), sid = jNext(), i = hubInfo(sid), n = HUB.filter(jDone).length, talk = jPlayed(sid) && !jDone(sid);
  $('lvPill').innerHTML = DOOR ? '👋 換下一位' : `${lv.name_zh}　<u>換年級</u>`;
  $('goT').textContent = talk ? `💬 和 ${jName(sid)} 聊聊` : n === 6 ? '▶ 再走一圈！' : n ? '▶ 繼續玩！' : '▶ 開始玩！';
  $('goS').textContent = `第 ${HUB.indexOf(sid) + 1} 站　${i.zh}・${i.title}`;
  homeMap(sid);
}
/* 首頁地圖：和走路時同一張田尾地圖，縮小到整條路線都看得到。走過的路變綠，小旅人站在往下一站的路上 */
const HM = { y: 130, h: 2060 };                    // 只取地圖中有路線的那一段
function homeMap(sid) {
  if (!bg || LV !== jLv()) { LV = jLv(); buildBg(); }
  const c = $('hmCv'), g = c.getContext('2d'), k = c.width / WORLD.w; c.height = HM.h * k;
  g.setTransform(k, 0, 0, k, 0, -HM.y * k); g.drawImage(bg, 0, 0);
  g.strokeStyle = '#3f9a6f'; g.lineWidth = 20; g.lineCap = 'round';
  if (!DOOR) HUB.filter(jDone).forEach(s => { const [A, B] = legOf(jSt(s)); g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); });
  const at = (x, y) => `left:${x / WORLD.w * 100}%;top:${(y - HM.y) / HM.h * 100}%`;
  const [A, B] = legOf(jSt(sid)), f = sid === 's1' ? 0 : .5;      // 第一段路很短，站在起點才不會擋到站名
  $('hmPins').innerHTML = HUB.map((s, n) => { const i = hubInfo(s), st = jSt(s), ok = jOpen(s); return `<button data-s="${s}" style="${at(st.x, st.y)};z-index:${9 - n}" class="${ok ? '' : 'lock'} ${s === sid && !DOOR ? 'now' : ''}"><i style="background-image:url(${i.bg})"><img src="img/npc_${s}.webp" alt=""></i><em>${jDone(s) ? '✓' : ok ? n + 1 : '🔒'}</em><span><b>${i.title}</b><small>${i.zh}${DOOR || !jPlayed(s) ? '' : ` ⭐${i.n} 🎁${eggN(s)}`}</small></span></button>`; }).join('')
    + `<div class="me" style="${at(A.x + (B.x - A.x) * f, A.y + (B.y - A.y) * f)}"><img src="${CHAR.hero.img}" alt=""><img src="${CHAR.buddy.img}" alt=""></div>`;
  $('hmPins').querySelectorAll('button').forEach(b => b.onclick = () => jOpen(b.dataset.s) ? jPlay(b.dataset.s) : toast('🔒 先玩完前一站，就會打開喔！'));
}
$('lvPill').onclick = () => DOOR ? doorReset() : jPick();
$('go').onclick = () => {
  const sid = J.sid = jNext();
  if (isReal() && !DOOR && !(jPlayed(sid) && !jDone(sid))) openTour(); else jPlay(sid);
};

/* ---------- 每一站 ---------- */
// 變變變玩過、還沒聊天：接著聊
function jPlay(sid) { J.sid = sid; if (!DOOR && jPlayed(sid) && !jDone(sid)) jTalk(sid); else openGarden(sid, save.lv); }
const jName = sid => jSt(sid).npc.split(' ').pop();
function jEnd() {                                  // 變變變結算畫面的按鈕
  lvSave(save.lv).play[G.sid] = 1; persist();
  return `${G.sent ? `<p class="nend">🌟 說了 ${G.sent} 次整句，好厲害！</p>` : ''}
    <button class="big" id="gTalk">💬 和 ${jName(G.sid)} 聊聊 ➜</button> <button class="ico" id="gAgain">🔁 再玩一次</button>${DOOR ? ' <button class="ico" id="gHome">🎮 換一站</button> <button class="ico" id="gBye">👋 換下一位</button>' : '<p><small>聊完就能拿花精靈和金幣！</small></p>'}`;
}
function jEndOn() {
  const sid = G.sid; $('gTalk').onclick = () => jTalk(sid); $('gAgain').onclick = startGarden;
  if (DOOR) { $('gHome').onclick = jQuit; $('gBye').onclick = doorReset; }
}
function jTalk(sid) {
  closeGarden(); $('home').classList.remove('on'); J.sid = sid; J.run++;
  const st = jSt(sid); openLevel(jLv(), { x: st.x, y: st.y + 70 }); startTalk(st);
}
const jAfterNext = sid => HUB.find(s => !jDone(s)) || HUB[(HUB.indexOf(sid) + 1) % 6];
function jAfter(st) {                              // 聊完的結算畫面：金幣、下一站
  const sid = J.sid, v = lvSave(save.lv);
  if (DOOR) return '<button class="big" id="go2">🎮 再玩一站</button><button class="big alt" id="bye">👋 換下一位</button>';
  const all = HUB.every(jDone), nx = jAfterNext(sid), i = hubInfo(nx);
  if (all) { v.at = HUB.indexOf(nx); persist(); }
  J.lap = all && sid === 's6';
  return `${coinStation(sid)}<p>${J.lap ? `🎉 ${LV.name_zh}六站全部完成！` : `下一站：<b>${i.zh}</b>・${i.title}`}</p>
    <button class="big" id="go2">${isReal() ? '👟 走去下一站' : J.lap ? '🔁 再走一圈' : '➜ 走去下一站'}</button><button class="ico" id="again2">再聊一次</button> <button class="ico" id="home2">回首頁</button>`;
}
function jAfterOn(st) {
  if (DOOR) { $('go2').onclick = jQuit; $('bye').onclick = doorReset; return; }
  $('again2').onclick = () => startTalk(st); $('home2').onclick = jLeave;
  $('go2').onclick = () => {
    const nx = jAfterNext(J.sid); closeTalk(); J.sid = nx;
    if (!isReal()) return jWalk(nx);
    if (Tour.on) tNext(J.lap); else openTour();
  };
}
// 螢幕上走：小旅人自己走過去，路上撿單字，到了就開始玩
async function jWalk(sid) {
  const st = jSt(sid), run = ++J.run, live = () => J.run === run, wait = ms => new Promise(r => setTimeout(r, ms));
  const i = HUB.indexOf(sid), [A, B] = legOf(st); if (!i) placeHero(START.x, START.y);
  S.auto = Math.hypot(B.x - A.x, B.y - A.y) / 6; S.path = [{ ...A }, { ...B }];
  $('jSkip').hidden = false; toast(`${st.emoji} 往 ${st.name_zh} 出發！`);
  while (live() && S.path.length) await wait(80);
  for (let k = 0; k < 30 && live() && !player.paused && !player.ended; k++) await wait(100);      // 等單字念完
  if (live()) jArrive(sid);
}
function jArrive(sid) { J.run++; S.path = []; $('jSkip').hidden = true; jPlay(sid); }
$('jSkip').onclick = () => jArrive(J.sid);

/* ---------- 離開 ---------- */
function jLeave() {                                // 收掉所有畫面，回首頁
  J.run++; closeTalk(); closeGarden(); $('jSkip').hidden = true; $('map').classList.remove('on');
  if (Tour.on) leaveTour(); else jHome();
}
// 返回鍵：真的走路玩到一半，回到走路畫面；其他回首頁
function jQuit() { if (Tour.on && G.on) { closeGarden(); tBack(); } else jLeave(); }
$('back').onclick = jLeave;

/* ---------- 門口版 ---------- */
let doorT = 0, doorTry = 0, doorCT = 0;
function doorStart() {
  document.body.classList.add('door'); doorReset(); doorT = Date.now(); clearInterval(toArena.boot);
  if (ARENA) document.querySelectorAll('.swap').forEach(b => { b.hidden = false; b.onclick = async () => { toast('⏳ 換遊戲…'); if (!await toArena()) toast('📶 現在連不上網路，先玩這個吧！'); }; });
  ['pointerdown', 'keydown'].forEach(t => addEventListener(t, () => { doorT = Date.now(); wakeOn(); }, true));
  setInterval(() => {
    if ($('pick').classList.contains('on')) {
      doorUpd();
      if (ARENA && Date.now() - doorT > 60000 && Date.now() - doorTry > 60000) { doorTry = Date.now(); toArena(); }      // 沒人玩：回擂台賽首頁（那裡會播影片）；斷線就一分鐘後再試
      return;
    }
    const moving = player.currentTime !== doorCT; doorCT = player.currentTime;      // 音檔卡在下載中不算「正在聽」
    if (sr || rec || !player.paused && !player.ended && moving) { doorT = Math.max(doorT, Date.now() - 30000); return; }      // 正在說、正在聽：至少再等 30 秒
    const s = (Date.now() - doorT) / 1000; if (s > 60) { doorReset(); if (ARENA) { doorTry = Date.now(); toArena(); } } else if (s > 50) toast('👋 還在玩嗎？點一下畫面就繼續');
  }, 1000);
}
function doorReset() {
  J.run++; closeTalk(); closeGarden(); $('jSkip').hidden = true; ['map', 'home'].forEach(s => $(s).classList.remove('on'));
  save = { levels: {}, mode: 'screen' }; persist(); srOff = ''; jPick();
}
/* 一、二年級可以點圖片和句子；三年級以上圖片和句子只能看，要用說的（2026-12-30）
 * 麥克風壞了、斷線也不開放點選，改請他找老師 */
const J_E1 = [{ name_zh: '國小一、二年級', name_en: 'Grades 1–2', touch: 1 }, { name_zh: '國小三年級', name_en: 'Grade 3', pal: 'red' }];
const jLock = () => DOOR && !save.touch;
const J_MIC = '🎤 麥克風現在不能用，請找老師幫忙。';
const jErr = e => /^(?:audio-capture|start|not-allowed|service-not-allowed|language-not-supported)$/.test(e) ? J_MIC : e === 'network' ? '📶 現在連不上網路。等一下再按 🎤 說一次，或請老師幫忙。' : '';
function jLook(box) {                              // 只能看：按鈕全部關掉，點了就提醒用說的
  box.onclick = jLock() ? () => toast('🎤 這裡只能看，按麥克風用英文說喔！') : null;
  if (jLock()) box.querySelectorAll('button').forEach(b => { b.disabled = true; b.onclick = null; });
}
function jRetry(me) {                              // 變變變沒說對：第一次請他再說，第二次起念一句給他跟著說
  const got = me.heard[0], bad = jErr(me.err); gUi(); $('gHeard').textContent = got ? '👂 我聽到：' + got : '';
  if (bad) { $('gTip').textContent = bad; return; }
  if (++G.tries < 2) { $('gTip').textContent = got ? `很勇敢！${G.T.hint[G.step]}` : '我沒聽清楚，再說一次好嗎？'; play(got ? 'audio/sys_tryagain.mp3' : 'audio/sys_unclear.mp3'); return; }
  const st = G.game && G.game.steps[G.step], bs = [...$('gCh').querySelectorAll('button')], b = bs.find(b => !(G.got || []).includes(b.dataset.k) && b.dataset.k !== '0') || bs[0], k = b.dataset.k;
  const x = gTx('me', st ? st.num ? 'n_' + k : st.color ? 'c_' + k : st.me ? st.me(k) : k : { need: k, color: 'c_' + k, many: 'n_' + k, act: 'a_' + k }[G.step]);
  b.classList.add('model'); $('gTip').textContent = `🗣️ 聽一次，再按 🎤 跟著說：${x ? x[0][0] : k}`; if (x) play(x[1]);
}
function doorUpd() { if (J.upd && $('pick').classList.contains('on')) { const w = J.upd; J.upd = null; w.postMessage('update'); } }
