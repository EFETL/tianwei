'use strict';
/* 試玩：幫農夫救花 Save the Garden
 * 核心：孩子說英文，花園就跟著變。沒有錯誤、沒有計時；說不出來可以點圖片，效果一樣。
 * 其他年級的提問和示範句在 play.json（tools/build_play.py），沒有寫到的共用這裡的。
 * 台詞在 garden.json（tools/make_audio.py 會產生 audio/g_*.mp3）。用 app.js 的 play、sr、norm、joinParts、noSpeech。
 */
const G = { on: false, run: 0, T: null };
const G_NEED = {      // 聽到這些字 → 花園發生什麼事（含常見的辨識誤聽）
  water: /\b(?:water|waters|watering|rain|rainy|drink|walter)\b/, sun: /\b(?:sun|sunny|sunlight|sunshine|light|son)\b/, love: /\b(?:love|loves|hug|hugs|care|heart)\b/ };
const G_COLOR = { red: /\b(?:red|read|rad|led)\b/, orange: /\boranges?\b/, yellow: /\byellow\b/, blue: /\b(?:blue|blew)\b/, purple: /\b(?:purple|violet)\b/,
  pink: /\b(?:pink|pinky|pick)\b/, white: /\b(?:white|why|wide)\b/, rainbow: /\b(?:rainbow|rain bow|rainbows|colorful|every colou?r|all colou?rs|all)\b/ };
const G_NUM = [, /\b(?:1|one|won|a flower)\b/, /\b(?:2|two|to|too)\b/, /\b(?:3|three|tree|free)\b/, /\b(?:4|four|for)\b/, /\b(?:5|five)\b/, /\b(?:6|six|sick)\b/, /\b(?:7|seven)\b/, /\b(?:8|eight|ate)\b/, /\b(?:9|nine)\b/, /\b(?:10|ten|tan)\b/];
const G_ACT = { jump: /\bjump(?:s|ing)?\b/, dance: /\bdanc(?:e|es|ing)\b/, run: /\b(?:runs?|running|ran)\b/, fly: /\b(?:fly|flies|flying|fry)\b/, swim: /\bswim(?:s|ming)?\b/, sing: /\b(?:sings?|singing|song)\b/,
  sleep: /\b(?:sleeps?|sleeping|sleepy)\b/, eat: /\b(?:eats?|eating|it's eating)\b/, spin: /\b(?:spin|spins|spinning|turn|turn around|roll)\b/, hide: /\b(?:hides?|hiding|hide and seek)\b/ };
const G_SILLY = { pizza: '🍕', milk: '🥛', juice: '🧃', candy: '🍬', cake: '🍰', chocolate: '🍫', 'ice cream': '🍦', noodles: '🍜', noodle: '🍜', rice: '🍚', hamburger: '🍔', burger: '🍔', bread: '🍞', egg: '🥚', eggs: '🥚', apple: '🍎', apples: '🍎', banana: '🍌', bananas: '🍌',
  coke: '🥤', cola: '🥤', tea: '🍵', coffee: '☕', cookie: '🍪', cookies: '🍪', toy: '🧸', toys: '🧸', tv: '📺', phone: '📱', money: '💰', book: '📖', books: '📖', bed: '🛏️', ball: '⚽', hat: '👒', dog: '🐶', cat: '🐱', chicken: '🍗', fish: '🐟', food: '🍽️', 'bubble tea': '🧋' };
const G_ICON = { water: '💧', sun: '☀️', love: '❤️', pizza: '🍕', jump: '⬆️', dance: '💃', run: '🏃', fly: '🪽', swim: '🏊', sing: '🎵', sleep: '💤', eat: '🍎', spin: '🌀', hide: '🙈' };
const G_DOT = { red: '#e8483f', orange: '#f08a2c', yellow: '#f6c62f', blue: '#3f8fe0', purple: '#8d5bc9', pink: '#f28cb4', white: '#fff', rainbow: 'conic-gradient(#e8483f,#f08a2c,#f6c62f,#4caf50,#3f8fe0,#8d5bc9,#e8483f)' };
const G_SPOT = [[66, 19], [43, 33], [59, 34], [75, 33], [50, 19], [91, 34], [82, 19], [35, 34], [97, 20], [34, 20]];      // [左右 %, 高度 %]，前五個是一開始枯掉的花；最前面留給花精靈
const G_ZH = { water: '水', sun: '陽光', love: '愛', red: '紅色', orange: '橘色', yellow: '黃色', blue: '藍色', purple: '紫色', pink: '粉紅色', white: '白色', rainbow: '彩虹色', jump: '跳', dance: '跳舞', run: '跑', fly: '飛', swim: '游泳', sing: '唱歌', sleep: '睡覺', eat: '吃東西', spin: '轉圈', hide: '躲起來', pizza: '披薩' };

// 播一句；被來電或鎖定畫面打斷時不會永遠等下去
function gPlay(src) {
  let t, n = 0, last = -1;
  const guard = new Promise(r => { t = setInterval(() => { const c = player.currentTime; n = player.paused || c === last ? n + 1 : 0; last = c; if (n >= 8) r(); }, 500); });
  return Promise.race([play(src), guard]).finally(() => clearInterval(t));
}
// 去掉「不要的」：no red i want yellow → 只留 yellow
const G_NEG = /\b(?:no|not|don't|can't|cannot|doesn't|isn't|without)(?: (?:very|so|too|want|like|need|it|a|an|the|any|more|some|to|say|be|by|go))* (?!i\b|i'm\b|just\b|and\b|but\b|know\b)\w+/g;
const G_WEAK = new Set("had up left right pick pinky why wide blew both boss plain son said hoppy hungry code wendy con ache king queen crow clown boat bowl scar music bert fog dock duke toll high pig all high choose shot nite walter mat nap fry light".split(' '));
// 說到哪些：照說的順序；有清楚的字時，不算只是「聽起來像」的字
function gPick(re, h) {
  const g = Object.keys(re).map(k => { const m = re[k].exec(h); return m && { k, i: m.index, weak: G_WEAK.has(m[0]) && m[0] !== k }; }).filter(Boolean).sort((a, b) => a.i - b.i);
  return (g.some(x => !x.weak) ? g.filter(x => !x.weak) : g).map(x => x.k);
}
// 台詞：先找這個年級的，沒有就用共用的。傳回 [[英文, 中文], 音檔]
function gTx(grp, id) {
  const own = G.L && G.L[grp][id], m = grp === 'me' ? 'me_' : '', t = own || G.T[grp][id];
  return t && [t, own ? `audio/y_${G.lv}_${G.sid}_${m}${id}.mp3` : `audio/${G.pre}${m}${id}.mp3`];
}
const gCnt = step => { const st = G.game && G.game.steps[step]; return st && st.need ? `🎯 ${Math.min(G.got.length, st.need)}／${st.need}　` : ''; };
const gTipOf = step => gCnt(step) + gTip0(step), gTip0 = step => { const f = G.L && G.L.frame[step]; return f ? `說一個單字也可以。挑戰整句：${f}` : G.T.tip[step]; };
// 說出整句：多一個獎勵（沒說整句也一樣過關）
const G_FULL = { e1: 3, e2: 4, j1: 6, hs: 8, ad: 5 };
function gStar(text) {
  if (norm(text).split(' ').length < G_FULL[G.lv]) return;
  G.sent++; gBurst('🌟', 10); const d = document.createElement('b'); d.className = 'nbadge full'; d.textContent = '🌟 說了整句！'; $('gFx').append(d); setTimeout(() => d.remove(), 2400);
}
const gWait = ms => new Promise(r => setTimeout(r, ms));
const gSave = () => (save.garden = save.garden || { sprites: {}, plays: 0 });

/* ---------- 開始、離開 ---------- */
async function openGarden(sid, lv) {
  play('audio/sys_go.mp3');                                   // 點擊當下先播一次，iPhone 之後才准自動播音
  $('home').classList.remove('on'); $('map').classList.remove('on'); $('garden').classList.add('on'); $('gUi').hidden = true; $('gEnd').hidden = true;
  G.on = true; const run = ++G.run; G.sid = sid; G.game = sid === 's2' ? null : STN[sid]; G.pre = G.game ? `x_${sid}_` : 'g_';
  try { G.TT = G.TT || { s2: await (await fetch('garden.json', { cache: 'no-cache' })).json(), ...await (await fetch('stations.json', { cache: 'no-cache' })).json() }; G.PL = G.PL || await (await fetch('play.json', { cache: 'no-cache' })).json(); } catch (e) { if (!gLive(run)) return; toast('📶 花園沒有載入成功，請再試一次。'); return closeGarden(); }
  if (!gLive(run)) return;                                    // 等資料時已經換到別站
  G.T = G.TT[sid]; G.lv = lv; G.L = G.PL[lv] && G.PL[lv][sid]; startGarden();
}
function closeGarden() { G.on = false; G.run++; gStop(); player.pause(); $('garden').classList.remove('on'); }
function startGarden() {
  G.sent = 0; $('gSkip').hidden = !jCanSkip(G.sid);
  $('gStage').classList.toggle('st', !!G.game); $('sScene').innerHTML = '';
  if (G.game) return sStart();
  const run = ++G.run; gStop();
  Object.assign(G, { step: 'need', water: false, sun: false, colors: [], n: 0, acts: 0, tries: 0, busy: false, pics: false, run });
  $('gStage').className = 'gstage'; $('gFx').innerHTML = ''; $('gEnd').hidden = true; $('gUi').hidden = false;
  fReset(); $('gSprite').hidden = true; $('gSprite').className = 'gsprite';
  $('gBed').innerHTML = G_SPOT.map(([x, y], i) => `<img class="gf" alt="" data-i="${i}" style="left:${x}%;bottom:${y}%;z-index:${50 - y}" ${i > 4 ? 'hidden' : ''} src="img/g_wilted.webp">`).join('');
  gDone(); gAsk('q1');
}
const gLive = run => G.on && G.run === run;

/* ---------- 農夫說話、作答區 ---------- */
function gLine(id) { if (!id) return gWait(700); const x = gTx('ben', id); if (!x) { console.error('沒有這句台詞', G.sid, id); return Promise.resolve(); } const run = G.run, [en, zh] = x[0]; $('gEn').textContent = en; $('gZh').textContent = zh; fPose(fPoseOf(id) || fRest()); G.last = x[1]; return gPlay(G.last).then(() => { if (gLive(run) && /^(?:silly|again)/.test(id)) fPose(fRest()); }); }
async function gAsk(id) {
  const run = G.run; G.busy = false; G.tries = 0; gUi();
  await gLine(id); if (!gLive(run)) return;
}
function gUi() {
  const off = noSpeech(), pics = G.pics || !!off;
  $('gMic').hidden = !!off; $('gMic').disabled = G.busy; $('gHeard').textContent = '';
  $('gTip').textContent = off || gTipOf(G.step);
  $('gPic').hidden = !!off; $('gPic').textContent = pics ? '🎤 只用說的' : '🖼️ 看圖片選';
  const list = { need: ['water', 'sun', 'pizza'], color: Object.keys(G_COLOR), many: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], act: Object.keys(G_ACT) }[G.step] || [];
  $('gCh').hidden = !pics;
  if (G.game) return sUi();
  $('gCh').innerHTML = list.map(k => `<button data-k="${k}" ${G.busy ? 'disabled' : ''}>${G.step === 'color' ? `<i style="background:${G_DOT[k]}"></i>` : `<i class="e">${G_ICON[k] || k}</i>`}<b>${G.step === 'many' ? G.T.num[k] : k}</b>${G_ZH[k] ? `<small>${G_ZH[k]}</small>` : ''}</button>`).join('');
  $('gCh').querySelectorAll('button').forEach(b => b.onclick = () => gAnswer(b.dataset.k, true));
  $('gFin').hidden = !(G.step === 'act' && G.acts > 0); $('gFin').textContent = '🎉 完成 Finish';
}
function gDone() { if (G.game) return sGoals(); $('gGoal').innerHTML = [['💧', G.water], ['☀️', G.sun], ['🎨', G.colors.length], ['🔢', G.n], ['🧚', G.acts]].map(([e, ok]) => `<i class="${ok ? 'ok' : ''}">${e}</i>`).join(''); }

/* ---------- 聽 ---------- */
function gListen() {
  if (G.busy) return;
  if (sr) {                                                    // 再按一次＝說完了
    const me = sr; if (me.stopping) return; me.stopping = true; clearTimeout(me.timer);
    try { me.r.stop(); } catch (e) {} me.timer = setTimeout(() => { try { me.r.abort(); } catch (e) {} me.done(); }, 2000); return;
  }
  player.pause();
  const run = G.run, step = G.step, me = sr = { r: new SR(), heard: [], err: '' }, r = me.r, b = $('gMic');
  r.lang = 'en-US'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
  b.classList.add('live'); b.textContent = '👂 我在聽…'; $('gHeard').textContent = '';
  me.done = () => { if (sr !== me) return; clearTimeout(me.timer); sr = null; gMicOff(); if (gLive(run) && G.step === step) gJudge(me); };
  r.onresult = e => {
    const all = [...e.results], n = Math.max(...all.map(x => x.length));
    me.heard = Array.from({ length: n }, (_, k) => joinParts(all.map(x => (x[k] || x[0]).transcript))).filter(Boolean);
    if (sr === me) $('gHeard').textContent = me.heard[0] ? '👂 ' + me.heard[0] : '';
  };
  r.onerror = e => { me.err = e.error; }; r.onend = me.done;
  me.timer = setTimeout(() => { try { r.stop(); } catch (e) {} setTimeout(() => { try { r.abort(); } catch (e) {} me.done(); }, 1500); }, 8000);
  try { r.start(); } catch (e) { me.err = 'start'; me.done(); }
}
function gMicOff() { const b = $('gMic'); b.classList.remove('live'); b.textContent = '🎤 按這裡說英文'; }
function gStop() { if (sr) { const me = sr; sr = null; clearTimeout(me.timer); try { me.r.abort(); } catch (e) {} } gMicOff(); }
// 把聽到的話變成動作；聽不懂傳 null
function gParse(step, text) {
  if (G.game) return sParse(step, text);
  const raw = norm(text), h = step === 'many' ? raw : raw.replace(G_NEG, ' '), pick = o => gPick(o, h);
  if (!h.trim()) return null;
  if (step === 'need') {
    const got = pick(G_NEED); if (got.length) return got;
    const s = Object.keys(G_SILLY).sort((a, b) => b.length - a.length).find(k => new RegExp(`\\b${k}\\b`).test(h)); return s ? ['silly:' + s] : null;
  }
  if (step === 'color') { const got = pick(G_COLOR); return got.length ? (got.includes('rainbow') || got.length > 2 ? ['rainbow'] : got) : null; }
  if (step === 'act') { const got = pick(G_ACT); return got.length ? got.slice(0, 2) : null; }
  return gNum(h);
}
const G_NUMW = 'zero one two three four five six seven eight nine ten'.split(' ');
function gNum(h, noun = 'flowers?') {                       // 以最後說的清楚數字為準（five no two → 2）；沒有才猜聽起來像的字
  if (/\b(?:more than|over) (?:10|ten)\b|\b(?:hundred|thousand|million|1[1-9]|[2-9]\d|\d{3,}|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/.test(h)) return ['11'];
  const sure = [...h.matchAll(/\b(?:10|[1-9]|one|two|three|four|five|six|seven|eight|nine|ten)\b/g)].pop();
  if (sure) return ['' + (+sure[0] || G_NUMW.indexOf(sure[0]))];
  if (/\b(?:many|a lot|lots)\b/.test(h) && !/\bhow many\b/.test(h)) return ['11'];
  const w = h.replace(new RegExp(`\\b(?:i want|i'd like|want|please|how many|${noun}|i|like)\\b`, 'g'), ' '), k = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(n => G_NUM[n].test(w)).pop();
  return k ? ['' + k] : new RegExp(`\\ban? (?:${noun})\\b`).test(h) ? ['1'] : null;
}
// 說兩種顏色時的示範句：I want red and yellow flowers.
const gMix = ks => ks.length < 2 ? 'c_' + ks[0] : 'c_' + Object.keys(G_COLOR).filter(c => ks.includes(c)).join('_');
// 說得合理、只是不在清單上，也算數（2026-12-24）：三個字以上馬上算；只說一兩個字，第二次就算
// 「不知道」、請對方再說一次、把題目念回來，不算
const gQ = () => norm($('gEn').textContent).split(' ');
function gReal(text) {
  const h = norm(text), w = h.split(' '), q = new Set(gQ());
  if (!/[a-z]{2}/.test(h)) return false;
  if (w.length < 8 && /\b(?:don't know|dunno|no idea|not sure|pardon|excuse me|say (?:it|that) again|don't understand|what does)\b/.test(h)) return false;
  if (w.length >= 3 && w.every(x => q.has(x))) return false;
  const put = G.game && G.game.steps[G.step].put;              // 帶什麼、加什麼：只說一個東西也馬上算
  return w.length >= 3 || G.tries >= 1 || !!put && w.some(x => x.length > 2 && !q.has(x) && !/^(?:yes|yeah|yep|nope|hello|hey|okay|what|why|how|who|and|the|you|umm?|uh|because|need|want|bring|like|please|sorry|thank|thanks|nothing|don't)$/.test(x));
}
// 要帶、要加的東西：直接收下。其他題目（顏色、交通工具…）畫面只有那幾種，就送一個還沒出現、孩子也沒說不要的
function gGift(text) {
  const st = G.game && G.game.steps[G.step];
  if (st && st.put) return ['gift'];
  if (st ? st.num : G.step === 'many') return ['' + (3 + Math.floor(Math.random() * 6))];
  const re = st ? st.re : { need: G_NEED, color: G_COLOR, act: G_ACT }[G.step], h = norm(text);
  const all = st ? st.list : G.step === 'need' ? ['water', 'sun'].filter(k => !G[k]) : Object.keys(re);
  const a = all.filter(k => !(re[k] && re[k].test(h))), b = a.filter(k => !(G.got || []).includes(k) && k !== G.last1), c = b.length ? b : a.length ? a : all;
  return [c[Math.floor(Math.random() * c.length)]];
}
async function gGive(text) {
  const run = G.run, k = gGift(text), name = k[0] === 'gift' ? '' : /^\d/.test(k[0]) ? '：' + k[0] : `：${zhOf(k[0])} ${k[0]}`;
  gStar(text); G.busy = true; gUi(); $('gHeard').textContent = '👂 我聽到：' + text; $('gTip').textContent = '👍 說得好！';
  gBurst('🎁', 6); const d = document.createElement('b'); d.className = 'nbadge gift'; d.textContent = '🎁 送你' + (name || '一個禮物！'); $('gFx').append(d); setTimeout(() => d.remove(), 2400);
  await gPlay('audio/sys_great.mp3'); if (!gLive(run)) return;
  G.busy = false; return gDo(k);
}
function gJudge(me) {
  for (const t of me.heard) { const a = gParse(G.step, t); if (a) {
    if (/^silly/.test(a[0]) && !(G.game && G.game.steps[G.step].put) && (++G.tries >= 2 || norm(t).split(' ').length >= 6)) return gGive(t);      // 好笑的答案笑一次就好，再說就過關；說了完整的句子，馬上算
    $('gHeard').textContent = '👂 我聽到：' + t; if (!/^(?:silly|fin)/.test(a[0])) gStar(t); return gDo(a); } }
  if (me.heard[0] && gReal(me.heard[0])) return gGive(me.heard[0]);
  if (/not-allowed|language-not-supported/.test(me.err)) srOff = '🎤 不能使用麥克風，點圖片也可以玩。';
  const got = me.heard[0], net = me.err === 'network';
  if (++G.tries >= 2 || srOff || net || /^(audio-capture|start)$/.test(me.err)) G.pics = true;
  gUi();
  $('gHeard').textContent = got ? '👂 我聽到：' + got : '';
  $('gTip').textContent = srOff || (net ? '📶 語音辨識連不上網路，點圖片也可以玩。' : got ? `很勇敢！${G.T.hint[G.step]}` : '我沒聽清楚，再說一次好嗎？');
  if (!srOff && !net) play(got ? 'audio/sys_tryagain.mp3' : 'audio/sys_unclear.mp3');
}
function gAnswer(k) { if (G.busy) return; gStop(); gDo([k === 'pizza' ? 'silly:pizza' : k]); }

/* ---------- 說了就會變 ---------- */
async function gDo(keys) {
  if (G.busy) return;
  if (G.game) return sDo(keys);
  const run = G.run, live = () => gLive(run), step = G.step; G.busy = true; ding(true);
  const heard = $('gHeard').textContent; gUi(); $('gHeard').textContent = heard;
  const me = async id => { const x = gTx('me', id); if (x) { $('gTip').textContent = '💬 ' + x[0][0]; await gPlay(x[1]); } return live(); };
  if (step === 'need') {
    if (keys[0].startsWith('silly:')) {
      fHead(G_SILLY[keys[0].slice(6)]); gShake(); await gLine('silly'); if (live()) { G.busy = false; gUi(); } return;
    }
    const fresh = keys.filter(k => k === 'love' || !G[k]);
    if (!fresh.length) { const e = fEgg(keys[0], step); await gLine(e ? fShow(e) : 'again_' + keys[0]); if (live()) { G.busy = false; gUi(); } return; }
    for (const k of fresh) {
      gNeed(k); fAct(k, step); if (!await me(k)) return;
      await gWait(k === 'love' ? 600 : 900); if (!live()) return;
    }
    if (G.water && G.sun) { G.step = 'color'; return gAsk('q2'); }
    return gAsk({ water: 'water1', sun: 'sun1', love: 'love' }[fresh.find(k => k !== 'love') || 'love']);
  }
  if (step === 'color') {
    G.colors = keys; gBloom(0); gDone();
    if (!await me(gMix(keys))) return;
    await gLine(keys.length > 1 ? 'c_mix' : 'c_' + keys[0]); if (!live()) return;
    G.step = 'many'; return gAsk('q3');
  }
  if (step === 'many') {
    const many = +keys[0] > 10, n = Math.min(10, +keys[0]);
    if (!many && !await me('n_' + n)) return;
    if (many) { await gLine('many'); if (!live()) return; }
    G.n = n; gDone();
    for (let i = 0; i < n; i++) { gBloom(i); $('gTip').textContent = '🌸 ' + G.T.num[i + 1]; ding(true); await gWait(i ? 330 : 420); if (!live()) return; }
    await gLine('n_' + n); if (!live()) return;
    gBorn(); await gWait(900); if (!live()) return;
    G.step = 'act'; return gAsk('q4');
  }
  for (const k of keys) {
    gAct(k); fAct(k, step); G.acts++; gDone(); const egg = fEgg(k, step);
    if (!await me('a_' + k)) return;
    await gLine(egg ? fShow(egg) : 'a_' + k); if (!live()) return;
  }
  gAsk('q5');
}
function gNeed(k) {
  const st = $('gStage'), fs = [...document.querySelectorAll('.gf:not([hidden])')];
  if (k === 'love') return gBurst('❤️', 14);
  G[k] = true; st.classList.add(k); gDone();
  if (k === 'water') { gRain(); setTimeout(() => st.classList.add('wet'), 700); }
  const both = G.water && G.sun;
  setTimeout(() => fs.forEach((f, i) => setTimeout(() => { if (f.isConnected && !G.colors.length) { f.src = both ? 'img/g_bud.webp' : f.src; f.classList.add('half'); if (both) f.classList.add('up'); gPop(f); } }, i * 90)), 700);
}
function gPop(f) { f.classList.remove('pop'); void f.offsetWidth; f.classList.add('pop'); }
function gBloom(i) {
  const f = document.querySelector(`.gf[data-i="${i}"]`), c = G.colors[i % G.colors.length];
  f.hidden = false; f.src = `img/g_${c}.webp`; f.classList.add('up'); gPop(f);
}
function gShake() { document.querySelectorAll('.gf').forEach(f => { f.classList.remove('no'); void f.offsetWidth; f.classList.add('no'); }); }
function gDrop(e) { const d = document.createElement('span'); d.className = 'gdrop'; d.textContent = e; $('gFx').append(d); setTimeout(() => d.remove(), 1900); }
function gBurst(e, n) {
  for (let i = 0; i < n; i++) { const d = document.createElement('span'); d.className = 'gup'; d.textContent = e; d.style.cssText = `left:${5 + Math.random() * 90}%;animation-delay:${Math.random() * .7}s;font-size:${18 + Math.random() * 18}px`; $('gFx').append(d); setTimeout(() => d.remove(), 2800); }
}
function gRain() {
  let h = ''; for (let i = 0; i < 46; i++) h += `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * .8}s"></i>`;
  const d = document.createElement('div'); d.className = 'grain'; d.innerHTML = h; $('gFx').append(d);
  setTimeout(() => { d.remove(); $('gStage').classList.remove('water'); }, 3400);
}
/* 花精靈：顏色跟著孩子選的花 */
function gBorn() {
  const c = G.colors[G.colors.length - 1], s = $('gSprite'), g = gSave();
  G.isNew = !g.sprites[c]; G.sprite = c; g.sprites[c] = (g.sprites[c] || 0) + 1; persist();
  s.src = `img/g_sprite_${c}.webp`; s.hidden = false; s.className = 'gsprite born'; gBurst('✨', 12); ding(true);
}
function gAct(k) {
  const s = $('gSprite'); s.className = 'gsprite'; void s.offsetWidth; s.classList.add('a-' + k);
  const fx = { sing: '🎵', sleep: '💤', eat: '🍎', fly: '✨', swim: '💦', dance: '🎶' }[k]; if (fx) gBurst(fx, 7);
}
async function gFinish() {
  if (G.game) return sFin();
  if (G.busy && G.step !== 'act') return;
  const run = ++G.run; gStop(); G.busy = true; gSave().plays++; persist();
  const g = gSave(), n = Object.keys(g.sprites).length;
  $('gUi').hidden = true; $('gEnd').hidden = false; gBurst('🌸', 16);
  $('gEnd').innerHTML = `<b>🎉 你救了花園！ You saved the garden!</b>
    <p>${G.isNew ? `新朋友：<b>${G.T.num && G_ZH[G.sprite]}花精靈</b>！` : `${G_ZH[G.sprite]}花精靈又來找你玩了！`}　找到 ${n}／8 隻</p>
    <div class="gcol">${Object.keys(G_COLOR).map(c => `<img src="img/g_sprite_${c}.webp" alt="${c}" class="${g.sprites[c] ? '' : 'q'}">`).join('')}</div>
    ${fEnd()}<p>${n < 8 ? '說別的顏色，會有不同的花精靈喔！' : '全部找到了，好厲害！'}</p>
    ${jEnd()}`;
  jEndOn();
  await gLine('end'); if (gLive(run)) G.busy = false;
}
$('gBack').onclick = () => jQuit();
$('gSkip').onclick = () => jTalk(G.sid);
$('gMic').onclick = gListen;
$('gPic').onclick = () => { if (G.busy) return; G.pics = !G.pics; gUi(); };
$('gFin').onclick = gFinish;
$('gRe').onclick = () => { if (!sr && !G.busy && G.last) play(G.last); };
$('gZhB').onclick = () => $('gZh').hidden = !$('gZh').hidden;
document.addEventListener('visibilitychange', () => { if (G.on && document.visibilityState === 'hidden') gStop(); });
