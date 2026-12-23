'use strict';
/* 人物表情＋藏起來的搞笑驚喜（六站共用）
 * POSE[站]：念哪一句台詞、孩子說了哪個字（r_字／a_字）→ 換哪張圖 img/n_<站>_<表情>.webp
 * EGG[站]：when(這次說的字, 上一次說的字, 步驟) 成立就出現；台詞是 egg_<名稱>；hint 是結算畫面給的小提示
 */
const POSES = {
  s1: 'stand laugh wow cheer dizzy windy sleepy point', s2: 'stand sad laugh wow wet dance sleep love', s3: 'stand laugh wow banana cold hot windy snow',
  s4: 'stand laugh wow cheer cry run shh silly', s5: 'stand laugh wow cheer dance sleep hide camera', s6: 'stand laugh wow cheer fan sorry yuck dance' };
const POSE = {
  s1: { more_pack: 'point', q_ride: 'cheer', walk: 'laugh', q_drive: 'point', r_go: 'cheer', r_stop: 'stand', r_fast: 'windy', r_slow: 'sleepy', r_turn: 'wow', r_back: 'windy', r_jump: 'wow', r_fly: 'cheer', egg_dizzy: 'dizzy', egg_space: 'wow', egg_snail: 'sleepy' },
  s2: { love: 'love', water1: 'laugh', sun1: 'love', q2: 'dance', q4: 'wow', a_dance: 'dance', a_sing: 'dance', a_sleep: 'sleep', a_eat: 'laugh', a_spin: 'dance', a_swim: 'laugh', end: 'dance', egg_wet: 'wet', egg_party: 'dance', egg_full: 'sleep' },
  s3: { r_night: 'wow', r_evening: 'wow', r_sunny: 'hot', r_hot: 'hot', r_rainy: 'banana', r_snowy: 'snow', r_cold: 'cold', r_windy: 'windy', r_cloudy: 'stand', r_rainbow: 'wow', end: 'laugh', egg_moon: 'laugh', egg_melt: 'hot', egg_gale: 'windy' },
  s4: { r_big: 'wow', r_tall: 'wow', r_small: 'laugh', r_short: 'laugh', r_hat: 'cheer', r_crown: 'cheer', r_bow: 'cheer', r_glasses: 'laugh', r_scarf: 'cheer', r_headphones: 'cheer', r_happy: 'cheer', r_sad: 'cry', r_angry: 'run', r_sleepy: 'shh', r_surprised: 'wow', r_silly: 'silly', r_scared: 'wow', r_shy: 'shh', egg_giant: 'run', egg_king: 'run', egg_star: 'cheer' },
  s5: { more_find: 'wow', q_act: 'cheer', r_jump: 'cheer', r_dance: 'dance', r_run: 'cheer', r_fly: 'wow', r_swim: 'laugh', r_sing: 'dance', r_sleep: 'sleep', r_eat: 'laugh', r_spin: 'dance', q_photo: 'camera', cheese: 'camera', egg_fly: 'laugh', egg_hide: 'hide', egg_party: 'dance' },
  s6: { more_food: 'cheer', h_0: 'stand', h_1: 'cheer', h_2: 'wow', h_3: 'fan', r_yummy: 'dance', r_hot: 'fan', r_sour: 'laugh', r_sweet: 'wow', r_cold: 'laugh', r_salty: 'sorry', r_yucky: 'sorry', egg_monster: 'wow', egg_icefire: 'wow', egg_boss: 'yuck' } };
const nSrc = (sid, p) => `img/n_${sid}_${p}.webp`;
const fNpc = () => G.game ? q$('.nbub img') || q$('.snpc') : $('gBen');
const fPoseOf = id => POSE[G.sid][id] || (/^silly|^again/.test(id) ? 'laugh' : /^(?:many|c_|r_)/.test(id) ? 'wow' : /^(?:n_|end|a_)/.test(id) ? (G.sid === 's2' ? 'laugh' : G.sid === 's3' ? 'wow' : 'cheer') : null);
const fRest = () => G.sid === 's2' && G.step === 'need' ? 'sad' : G.sid === 's3' && G.wpose || 'stand';
function fPose(p) {
  const el = fNpc(); if (!el) return; const now = el.dataset.p; if (now === p) return;
  el.dataset.p = p; el.src = nSrc(G.sid, p);
  again(el, p === fRest() ? 'nup' : /laugh|silly/.test(p) ? 'nlaugh' : /dance|cheer/.test(p) ? 'ndance' : 'npop');
}
function fReset() { G.last1 = null; G.wpose = null; G.eggNew = []; G.chili = 0; POSES[G.sid].split(' ').forEach(p => { new Image().src = nSrc(G.sid, p); }); const e = fNpc(); if (e) { e.dataset.p = ''; fPose(fRest()); } }
// 孩子說的字一變成動作，站上的人馬上有反應（不等示範句念完）
function fAct(k, step) {
  const id = (G.sid === 's2' && step === 'act' ? 'a_' : k === 'cheese' && G.sid === 's5' ? '' : 'r_') + k;
  const p = G.sid === 's2' && step === 'need' ? { water: 'laugh', sun: 'love', love: 'love' }[k] : fPoseOf(id); if (p) fPose(p);
  if (G.sid === 's3' && step === 'weather' && S_WEA[k]) G.wpose = p;
}
// 好笑的答案：掉下來落在人物頭上晃一晃
function fHead(e) {
  const n = fNpc(), a = n.getBoundingClientRect(), b = $('gStage').getBoundingClientRect(); fPose('laugh'); fBoing();
  const d = document.createElement('span'); d.className = 'nhead'; d.textContent = e; d.style.cssText = `left:${a.left - b.left + a.width / 2}px;top:${Math.max(4, a.top - b.top + a.height * .1)}px`;
  $('gFx').append(d); setTimeout(() => d.remove(), 2600);
}
function fBoing() {
  try { const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime; o.type = 'triangle'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(620, t + .16); o.frequency.exponentialRampToValueAtTime(240, t + .38); g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.0001, t + .42); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + .45); } catch (e) {}
}
const fAdd = (html, ms) => { const d = document.createElement('div'); d.className = 'nfx'; d.innerHTML = html; $('gFx').append(d); setTimeout(() => d.remove(), ms); return d; };
const fSet = (el, c, ms) => { if (!el) return; again(el, c); setTimeout(() => el.classList.remove(c), ms); };

const EGG = {
  s1: {
    dizzy: { hint: '一直掉頭會怎樣？', when: (k, l) => k === 'turn' && l === 'turn', run() { fSet(q$('.rj'), 'spin3', 1900); gBurst('💫', 12); } },
    space: { hint: '在天上飛的時候，再快一點？', when: (k, l) => (k === 'fast' && l === 'fly') || (k === 'fly' && l === 'fast'), run() { q$('.ride').classList.add('fly'); $('sScene').classList.add('space'); gBurst('⭐', 14); } },
    snail: { hint: '慢，再慢一點？', when: (k, l) => k === 'slow' && l === 'slow', run() { fAdd('<i class="snail">🐌</i>', 5200); } } },
  s2: {
    wet: { hint: '一直澆水會怎樣？', when: (k, l, s) => s === 'need' && k === 'water' && G.water, run() { gRain(); gBurst('💦', 12); } },
    party: { hint: '先唱歌，再跳舞？', when: (k, l, s) => s === 'act' && k === 'dance' && l === 'sing', run() { fSet($('gStage'), 'disco', 4200); gBurst('🎶', 14); } },
    full: { hint: '吃飽了，會想做什麼？', when: (k, l, s) => s === 'act' && k === 'sleep' && l === 'eat', run() { gBurst('💤', 14); } } },
  s3: {
    moon: { hint: '晚上出太陽？', when: (k, l) => k === 'sunny' && /\bt-night\b/.test($('sScene').className), run() { fAdd('<i class="moon">🌙</i><i class="moon m2">😵</i>', 4600); } },
    melt: { hint: '下雪以後，突然很熱？', when: (k, l) => k === 'hot' && /^(?:snowy|cold)$/.test(l), run() { fAdd('<i class="melt">⛄</i>', 4200); gBurst('💧', 14); } },
    gale: { hint: '風很大，再更大？', when: (k, l) => k === 'windy' && l === 'windy', run() { fSet(q$('.lans'), 'blown', 3600); gBurst('🍃', 16); } } },
  s4: {
    giant: { hint: '已經很大了，再大一點？', when: k => k === 'big' && q$('.cb').classList.contains('z-big'), run() { q$('.cb').className = 'cb z-giant'; fSet($('gStage'), 'quake', 1200); } },
    king: { hint: '戴皇冠的仙人掌生氣了？', when: k => k === 'angry' && q$('.w-crown'), run() { fSet($('gStage'), 'quake', 1200); gBurst('👑', 12); } },
    star: { hint: '帽子、眼鏡、耳機全部戴上？', when: k => S_WEAR[k] && q$('.w-hat,.w-crown') && q$('.w-glasses') && q$('.w-headphones'), run() { fSet($('gStage'), 'disco', 4200); gBurst('🎸', 12); } } },
  s5: {
    fly: { hint: '貓和狗會飛嗎？', when: k => k === 'fly' && G.got.some(x => /cat|dog|rabbit|frog|squirrel/.test(x)), run() { qa$('.pet').forEach((p, i) => { p.style.setProperty('--i', i); fSet(p, 'soar', 3800); }); } },
    hide: { hint: '叫他們全部躲起來？', when: k => k === 'hide', run() { qa$('.pet').forEach(p => fSet(p, 'gone', 3400)); fAdd('<i class="peek">👀</i><i class="peek p2">👀</i>', 3400); } },
    party: { hint: '先唱歌，再跳舞？', when: (k, l) => k === 'dance' && l === 'sing', run() { fSet($('gStage'), 'disco', 4200); gBurst('🎶', 14); } } },
  s6: {
    monster: { hint: '三種料都放奇怪的東西？', when: () => false, run() { fSet(q$('.bowl'), 'alive', 3800); const t = q$('.tops'); t.insertAdjacentHTML('beforeend', '<i class="meyes">👀</i>'); } },
    icefire: { hint: '很多辣椒，可是麵是冰的？', when: k => k === 'cold' && G.chili >= 8, run() { gBurst('🔥', 9); gBurst('❄️', 9); fSet(q$('.eater'), 'shake', 1600); } },
    boss: { hint: '說兩次難吃，老闆會怎樣？', when: (k, l) => k === 'yucky' && l === 'yucky', run() { gBurst('🤢', 9); } } } };
const eggSave = sid => { save.eggs = save.eggs || {}; return (save.eggs[sid] = save.eggs[sid] || {}); };
const eggN = sid => Object.keys(EGG[sid]).filter(k => eggSave(sid)[k]).length;
function fShow(name) {
  const g = eggSave(G.sid); if (!g[name]) G.eggNew.push(name); g[name] = (g[name] || 0) + 1; persist();
  EGG[G.sid][name].run(); fPose(POSE[G.sid]['egg_' + name]); fBoing();
  const d = document.createElement('b'); d.className = 'nbadge'; d.textContent = '🎁 發現驚喜！'; $('gFx').append(d); setTimeout(() => d.remove(), 2400);
  return 'egg_' + name;
}
// 說完一個字（畫面已經變了）→ 有沒有碰到驚喜；有就傳回要念的台詞
function fEgg(k, step, before) {
  const l = G.last1; G.last1 = k;
  const n = Object.keys(EGG[G.sid]).find(x => EGG[G.sid][x].when(k, l, step, before)); return n ? n : null;
}
function fEnd() {
  const n = eggN(G.sid), miss = Object.keys(EGG[G.sid]).filter(k => !eggSave(G.sid)[k]);
  return `<p class="nend">🎁 驚喜 ${n}／3${G.eggNew.length ? '　這次找到新的！' : ''}${miss.length ? `<br><small>小提示：${EGG[G.sid][miss[0]].hint}</small>` : '　全部找到了！'}</p>${coinStation(G.sid)}`;
}
