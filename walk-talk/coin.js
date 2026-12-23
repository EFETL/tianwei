'use strict';
/* 金幣換點數（2026-12-23 Kevin 定的數字；要改只改 COIN 這一行）
 * 走 step 步 1 枚、走路（或「坐著動一動」）每天最多 walkMax 枚；每站每天第一次玩完 station 枚；trade 枚換老師 1 點
 * 金幣只存在這支手機 save.coin；老師長按 3 秒扣金幣，點數由老師自己登記
 */
const GC = '<img class="gc" src="img/coin.webp" alt="金幣">';
const COIN = { step: 50, walkMax: 10, station: 3, trade: 10 };
const MOVES = [['Wave your hands.', '揮揮手', '👋'], ['Clap ten times.', '拍手十下', '👏'], ['Touch your nose.', '摸摸鼻子', '👃'], ['Take a deep breath.', '深呼吸一次', '🌬️'], ['Give me a big smile.', '笑一個大大的', '😄'],
  ['Blink five times.', '眨眼五下', '😉'], ['Find something green.', '找一個綠色的東西', '🌿'], ['Shake your head.', '搖搖頭', '🙂'], ['Say hello to someone.', '跟一個人說 Hello', '🙋'], ['Open and close your hands.', '手打開，再握起來', '✋']];
function cSave() {
  const c = save.coin = save.coin || { n: 0, rem: 0, log: [], mv: 0 };
  if (c.day !== today()) Object.assign(c, { day: today(), walk: 0, rem: 0, st: {} });      // 新的一天：上限重新算，金幣留著
  return c;
}
const cStation = () => Object.keys(cSave().st).length * COIN.station, cPts = () => Math.floor(cSave().n / COIN.trade), cFull = () => cSave().walk >= COIN.walkMax;
function coinStep(n) {                                    // 真的走路時每一步都會叫；走路中不出聲、不跳畫面
  const c = cSave(); if (cFull()) return;
  c.rem += n;
  while (c.rem >= COIN.step && !cFull()) { c.rem -= COIN.step; c.walk++; c.n++; }
  persist(); coinDraw();
}
function coinStation(sid) {                               // 玩完一站的結算畫面用，回傳一行字
  const c = cSave(); if (c.st[sid]) return `<p class="cend">${GC} 這一站今天拿過金幣了　共 ${c.n} 枚</p>`;
  c.st[sid] = 1; c.n += COIN.station; persist(); coinDraw();
  return `<p class="cend new">${GC} +${COIN.station}　You got ${COIN.station} coins!　<small>共 ${c.n} 枚</small></p>`;
}
function coinDraw() { document.querySelectorAll('.coinbtn').forEach(b => { b.innerHTML = `${GC} ${cSave().n}`; b.setAttribute('aria-label', `我的金幣 ${cSave().n} 枚`); b.onclick = openCoin; }); }

/* ---------- 我的金幣 ---------- */
const Coin = { from: 'hub', pts: 1, hold: 0, t: 0 };
function openCoin() {
  Coin.from = ['tour', 'hub', 'home'].find(s => $(s).classList.contains('on')) || 'home';
  $(Coin.from).classList.remove('on'); $('coin').classList.add('on'); coinHome();
}
function leaveCoin() {
  coinStop(); player.pause(); $('coin').classList.remove('on'); $(Coin.from).classList.add('on'); coinDraw();
  if (Coin.from === 'tour' && Tour.phase !== 'done' && Tour.phase !== 'rest') tDraw();
}
function coinStop() { clearTimeout(Coin.hold); clearInterval(Coin.t); Coin.hold = 0; }
const cBar = (n, m) => `<div class="rb"><i style="width:${n / m * 100}%"></i></div>`;
function coinHome() {
  coinStop(); const c = cSave(), p = cPts(), k = COIN.trade - c.n % COIN.trade, sm = HUB.length * COIN.station;
  $('coinBody').innerHTML = `<h2>我的金幣 <small>My Coins</small></h2><div class="cbig">${GC} ${c.n}</div>
    <p>${p ? `可以換 <b>${p}</b> 點！ You have enough coins!` : `再 ${k} 枚就能換 1 點`}</p>
    ${p ? '<button class="big" id="cTr">🙋 找老師換點數</button>' : ''}
    <div class="cbox"><p>👟 今天走路 ${c.walk}／${COIN.walkMax} 枚</p>${cBar(c.walk, COIN.walkMax)}<p>🎤 今天說英文 ${cStation()}／${sm} 枚</p>${cBar(cStation(), sm)}
      ${cFull() ? '<p class="cfull">🌟 今天的走路金幣存滿囉！休息一下。<br>Take a break. See you tomorrow!</p>' : ''}</div>
    ${cFull() ? '' : '<button class="ico" id="cMv">🪑 不方便走路？坐著動一動</button>'}
    <details><summary>怎麼得到金幣？</summary><ul><li>👟 走 ${COIN.step} 步得 1 枚，每天最多 ${COIN.walkMax} 枚</li><li>🎤 玩完一站得 ${COIN.station} 枚，每站每天一次</li><li>🪑 坐著動一動也能得金幣，和走路算在一起</li><li>⭐ ${COIN.trade} 枚找老師換 1 點</li><li>📱 金幣只存在這支手機，換手機或清除資料就會不見</li></ul></details>
    ${c.log.length ? `<details><summary>換過的紀錄</summary><ul>${c.log.slice(-10).reverse().map(l => `<li>${l.t}　換了 ${l.p} 點（${l.p * COIN.trade} 枚）</li>`).join('')}</ul></details>` : ''}`;
  if (p) $('cTr').onclick = () => { Coin.pts = 1; coinTrade(); play('audio/sys_trade.mp3'); };
  if ($('cMv')) $('cMv').onclick = () => coinMove();
}

/* ---------- 坐著動一動（不方便走路的孩子） ---------- */
function coinMove() {
  coinStop(); const c = cSave(), i = c.mv % MOVES.length, [en, zh, em] = MOVES[i];
  $('coinBody').innerHTML = `<h2>坐著動一動 <small>Move a little</small></h2><div class="cbig mv">${em}</div><h2 class="cen">${en}</h2><p>${zh}</p>
    <button class="big" id="cOk" disabled>先做做看…</button><p><button class="ico" id="cAg">🔊 再聽一次</button> <button class="ico" id="cNx">🔄 換一個</button></p><p class="tip">做你方便的就好，不方便的可以換一個</p><button class="ico" id="cBk">回我的金幣</button>`;
  const say = () => play(`audio/sys_mv${i}.mp3`), t0 = performance.now(); say();
  Coin.t = setInterval(() => { if (performance.now() - t0 < 6000) return; clearInterval(Coin.t); $('cOk').disabled = false; $('cOk').textContent = '✅ 我做完了'; }, 300);
  $('cAg').onclick = say; $('cNx').onclick = () => { c.mv++; persist(); coinMove(); }; $('cBk').onclick = coinHome;
  $('cOk').onclick = () => {
    const c = cSave(); if (cFull()) return coinHome();
    c.mv++; c.walk++; c.n++; persist(); coinStop();
    $('coinBody').innerHTML = `<div class="cbig">${GC} +1</div><h2>你得到一枚金幣！</h2><p>You got a coin!　今天 ${c.walk}／${COIN.walkMax} 枚</p>${cFull() ? '<p class="cfull">🌟 今天存滿囉！休息一下，明天再玩。</p>' : '<button class="big" id="cMo">再做一個</button> '}<button class="ico" id="cBk">回我的金幣</button>`;
    play('audio/sys_coin.mp3'); if ($('cMo')) $('cMo').onclick = coinMove; $('cBk').onclick = coinHome;
  };
}

/* ---------- 兌換（老師長按 3 秒） ---------- */
function coinTrade() {
  coinStop(); const c = cSave(), max = cPts(); if (!max) return coinHome();
  Coin.pts = Math.min(Coin.pts, max); const cost = Coin.pts * COIN.trade;
  $('coinBody').innerHTML = `<h2>請把手機交給老師 <small>Please give your phone to your teacher.</small></h2><p class="cbub">🗣️ 先用英文說：<b>I have ${c.n} coins!</b></p>
    <div class="cbox trade"><p>我的金幣　<b>${c.n} ${GC}</b></p><p>這次要換　<button class="ico" id="cMi" aria-label="少換 1 點" ${Coin.pts < 2 ? 'disabled' : ''}>−</button> <b>${Coin.pts} 點 ⭐</b> <button class="ico" id="cPl" aria-label="多換 1 點" ${Coin.pts >= max ? 'disabled' : ''}>＋</button></p><p>扣掉 ${cost} 枚，剩下 <b>${c.n - cost} ${GC}</b></p></div>
    <p>🔒 只有老師可以按喔！ Teacher only</p><button class="hold" id="cHold"><i></i><span>老師長按 3 秒：已兌換 Done</span></button><button class="ico" id="cBk">取消 Cancel</button>`;
  $('cMi').onclick = () => { Coin.pts--; coinTrade(); }; $('cPl').onclick = () => { Coin.pts++; coinTrade(); }; $('cBk').onclick = coinHome;
  const h = $('cHold'), end = () => { clearTimeout(Coin.hold); Coin.hold = 0; h.classList.remove('on'); };
  h.onpointerdown = e => { if (!e.isPrimary) return; e.preventDefault(); end(); h.classList.add('on'); Coin.hold = setTimeout(coinDone, 3000); };
  h.onpointerup = h.onpointerleave = h.onpointercancel = end; h.oncontextmenu = e => e.preventDefault();
}
function coinDone() {
  Coin.hold = 0; const c = cSave(), p = Coin.pts, cost = p * COIN.trade; if (p < 1 || c.n < cost) return coinHome();
  c.n -= cost; c.log.push({ t: new Date().toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }), p }); c.log = c.log.slice(-30); persist(); coinDraw();
  $('coinBody').innerHTML = `<div class="cbig">⭐ ${p} 點</div><h2>換到點數囉！</h2><p>You got your points!</p><p class="cbub">老師，請登記 <b>${p} 點</b><br><small>${c.log[c.log.length - 1].t}　剩下 ${c.n} 枚金幣</small></p><p class="cbub">🗣️ <b>Thank you, teacher!</b></p><button class="big" id="cBk">好了</button>`;
  play('audio/sys_traded.mp3'); const b = $('cBk'); b.disabled = true; setTimeout(() => { b.disabled = false; }, 800); b.onclick = coinHome;
}
$('coinBack').onclick = leaveCoin;
addEventListener('blur', () => { if (Coin.hold) { clearTimeout(Coin.hold); Coin.hold = 0; const h = $('cHold'); if (h) h.classList.remove('on'); } });
coinDraw();
