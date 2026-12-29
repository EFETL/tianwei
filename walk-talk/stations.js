'use strict';
/* 說英文，變變變：遊客中心 s1、天乙宮 s3、花間小舖 s4、怡心園 s5、夜市 s6（公路花園 s2 在 garden.js）
 * 聽、說、作答區共用 garden.js；這裡只寫每一站「聽到什麼 → 畫面怎麼變」。
 * 台詞改 tools/build_stations.py。步驟設定：
 *   list 圖片選項　re 聽到哪些字（含常見誤聽）　max 一次最多幾個　need 要集滿幾個　repeat 可以一直玩　num 數字題
 *   run(k) 畫面變化　me(k) 示範句　line(k) 站上的人回應　silly 額外的好笑答案　next 下一步
 */
const X = p => `img/x_${p}.webp`;
const rx = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, new RegExp(`\\b(?:${v})\\b`)]));
const pic = p => `<img src="${X(p)}" alt="">`, emo = e => `<i class="e">${e}</i>`;
const q$ = s => document.querySelector('#sScene ' + s), qa$ = s => [...document.querySelectorAll('#sScene ' + s)];
const again = (el, c) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const S_ZH = { map: '地圖', water: '水', hat: '帽子', camera: '相機', umbrella: '雨傘', sandwich: '三明治', shoes: '鞋子', bag: '背包',
  bike: '腳踏車', car: '車子', bus: '公車', train: '火車', boat: '船', plane: '飛機', scooter: '機車', balloon: '熱氣球',
  go: '走', stop: '停', fast: '快', slow: '慢', turn: '掉頭', back: '倒退', jump: '跳', fly: '飛',
  morning: '早上', afternoon: '下午', evening: '傍晚', night: '夜晚', sunny: '晴天', rainy: '雨天', cloudy: '多雲', windy: '颳風', snowy: '下雪', hot: '熱', cold: '冷', rainbow: '彩虹',
  big: '大', small: '小', tall: '高', short: '矮', crown: '皇冠', bow: '蝴蝶結', glasses: '眼鏡', scarf: '圍巾', headphones: '耳機',
  happy: '開心', sad: '難過', angry: '生氣', sleepy: '想睡', surprised: '驚訝', silly: '搞笑', scared: '害怕', shy: '害羞',
  cat: '貓', dog: '狗', bird: '鳥', rabbit: '兔子', frog: '青蛙', duck: '鴨子', squirrel: '松鼠', butterfly: '蝴蝶', cheese: '起司',
  egg: '蛋', beef: '牛肉', fish: '魚', corn: '玉米', tomato: '番茄', mushroom: '香菇', candy: '糖果', yummy: '好吃', sour: '酸', sweet: '甜', salty: '鹹', yucky: '難吃' };
const zhOf = k => S_ZH[k] || G_ZH[k] || '';
const npc = n => `<img class="snpc" src="${nSrc(n, 'stand')}" alt="">`;
const ANIMALS = { elephant: '🐘', lion: '🦁', tiger: '🐯', panda: '🐼', bear: '🐻', monkey: '🐵', pig: '🐷', cow: '🐮', horse: '🐴', sheep: '🐑', dinosaur: '🦖', snake: '🐍', turtle: '🐢', mouse: '🐭', penguin: '🐧', fox: '🦊', bee: '🐝' };
const S_PACK = { money: '💰', wallet: '👛', sunscreen: '🧴', 'sun cream': '🧴', sunglasses: '🕶️', jacket: '🧥', coat: '🧥', raincoat: '🧥', clothes: '👕', tissue: '🧻', tissues: '🧻', 'toilet paper': '🧻', mask: '😷', medicine: '💊', 'first aid kit': '🩹', towel: '🧺', fruit: '🍎', 'power bank': '🔋', charger: '🔋', ticket: '🎫', key: '🔑', friend: '👫', family: '👨‍👩‍👧', notebook: '📓', pen: '🖊️', watch: '⌚', fan: '🪭', 'bug spray': '🦟', 'mosquito spray': '🦟', flashlight: '🔦', music: '🎵', guitar: '🎸', game: '🎮', chair: '🪑', tent: '⛺', blanket: '🧺', basket: '🧺', kite: '🪁' };

const STN = {
  /* ---------- 遊客中心：出發去玩 ---------- */
  s1: { zh: '遊客中心', title: '出發去玩', en: 'Let\'s Go!', what: '交通工具', done: '你完成了旅行！ What a trip!', first: 'pack', goals: [['🎒', 'pack'], ['🚲', 'ride'], ['📣', 'drive']],
    coll: ['bike', 'car', 'bus', 'train', 'boat', 'plane', 'scooter', 'balloon'], cimg: k => pic('ride_' + k), unit: '種',
    scene: () => `<div class="strip"><img src="${X('s1_bg')}" alt=""><img class="fl" src="${X('s1_bg')}" alt=""><img src="${X('s1_bg')}" alt=""><img class="fl" src="${X('s1_bg')}" alt=""></div>${npc('s1')}<div class="items"></div><div class="ride" hidden><div class="rj"><img alt=""></div></div>`,
    init() { G.v = { sp: 0, dir: 1 }; const a = G.anim = q$('.strip').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], { duration: 15000, iterations: Infinity }); a.currentTime = 15e6 + 1500; a.pause(); },
    steps: {
      pack: { list: ['map', 'water', 'hat', 'camera', 'umbrella', 'sandwich', 'shoes', 'bag'], need: 3, max: 3, next: 'ride', silly: { ...ANIMALS, ...S_PACK }, sillyIn: true, put(e) { const d = document.createElement('span'); d.className = 'it'; d.textContent = e; q$('.items').append(d); }, icon: k => emo({ map: '🗺️', water: '💧', hat: '👒', camera: '📷', umbrella: '☂️', sandwich: '🥪', shoes: '👟', bag: '🎒' }[k]),
        re: rx({ map: 'maps?|mat|nap', water: 'waters?|walter|drinks?', hat: 'hats?|caps?|had', camera: 'cameras?|phone', umbrella: 'umbrellas?', sandwich: 'sandwich|sandwiches|lunch|snacks?|food', shoes: 'shoes?|sneakers|choose', bag: 'bags?|backpack' }),
        run(k) { const d = document.createElement('span'); d.className = 'it'; d.textContent = { map: '🗺️', water: '💧', hat: '👒', camera: '📷', umbrella: '☂️', sandwich: '🥪', shoes: '👟', bag: '🎒' }[k]; q$('.items').append(d); } },
      ride: { list: ['bike', 'car', 'bus', 'train', 'boat', 'plane', 'scooter', 'balloon'], next: 'drive', icon: k => pic('ride_' + k), me: k => 'r_' + k, line: k => 'r_' + k,
        re: rx({ bike: 'bikes?|bicycles?|cycle', car: 'cars?|taxi|uber|drives?|driving', bus: 'bus|buses|boss', train: 'trains?|mrt', boat: 'boats?|ships?|both', plane: 'planes?|airplanes?|plain', scooter: 'scooters?|motorcycles?|motorbikes?', balloon: 'balloons?|hot air' }),
        odd: { walk: [/\b(?:walk|walking|foot|feet|run)\b/, '👟', 'walk'] }, silly: { ...ANIMALS, rocket: '🚀', dragon: '🐉' },
        run(k) { q$('.items').classList.add('gone'); const r = q$('.ride'); r.hidden = false; r.querySelector('img').src = X('ride_' + k); again(r, 'in'); sAdd(k); } },
      drive: { list: ['go', 'stop', 'fast', 'slow', 'turn', 'back', 'jump', 'fly'], repeat: true, max: 3, line: k => 'r_' + k, icon: k => emo({ go: '🟢', stop: '✋', fast: '💨', slow: '🐢', turn: '↩️', back: '⏪', jump: '⬆️', fly: '🪽' }[k]),
        re: rx({ go: 'go|goes|going|let\'s go|start', stop: 'stop|stops|stopped|red light', fast: 'fast|faster|quick|quickly|hurry', slow: 'slow|slowly|slower|so low', turn: 'turn|turns|around|left|right', back: 'back|backwards?', jump: 'jump|jumps|jumping|hop', fly: 'fly|flies|flying|fry|up' }),
        enter() { q$('.snpc').remove(); const d = document.createElement('div'); d.className = 'nbub'; d.innerHTML = `<img src="${nSrc('s1', 'stand')}" alt="">`; $('sScene').append(d); },
        run(k) {
          $('sScene').classList.remove('space'); const v = G.v, r = q$('.ride'), im = r.querySelector('img');
          if (k === 'stop') { v.sp = 0; r.classList.remove('fly'); }
          if (k === 'go') { v.sp = 1; v.bk = 1; } if (k === 'fast') { v.sp = 3.6; } if (k === 'slow') v.sp = .35;
          if (k === 'back') { v.bk = -1; v.sp = v.sp || 1; } if (k === 'turn') { v.dir *= -1; v.bk = 1; v.sp = v.sp || 1; im.classList.toggle('fl', v.dir < 0); }
          if (k === 'fly') { r.classList.add('fly'); v.sp = v.sp || 1; gBurst('✨', 8); } if (k === 'jump') again(q$('.rj'), 'hop');
          const rate = v.sp * v.dir * (v.bk || 1); if (rate) { G.anim.updatePlaybackRate(rate); G.anim.play(); } else G.anim.pause();
          r.classList.toggle('mv', !!v.sp); r.classList.toggle('quick', v.sp > 2); if (k === 'fast') gBurst('💨', 8);
        } } } },

  /* ---------- 天乙宮：天空變變變 ---------- */
  s3: { zh: '天乙宮', title: '天空變變變', en: 'Sky Magic', what: '天氣', done: '你是天氣魔法師！ You are a sky wizard!', first: 'time', goals: [['🕐', 'time'], ['🎨', 'color'], ['🔢', 'many'], ['🌈', 'weather']],
    coll: ['sunny', 'rainy', 'cloudy', 'windy', 'snowy', 'hot', 'cold', 'rainbow'], cimg: k => emo(S_WEA[k]), unit: '種',
    scene: () => `<img class="sbg" src="${X('s3_bg')}" alt=""><div class="arc"></div><div class="tint"></div><div class="stars">${Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 37) % 97}%;top:${(i * 23) % 36}%;animation-delay:${i % 5 * .4}s">✦</i>`).join('')}</div><div class="lans"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 12Q50 21 100 12M0 30Q50 39 100 30"/></svg>${S_LAN.map(([x, y], i) => `<img class="lan" hidden data-i="${i}" style="left:${x}%;top:${y}%;animation-delay:${-i * .37}s" alt="">`).join('')}</div><div class="wea"></div>${npc('s3')}`,
    steps: {
      time: { list: ['morning', 'afternoon', 'evening', 'night'], next: 'color', line: k => 'r_' + k, icon: k => emo({ morning: '🌅', afternoon: '🌞', evening: '🌇', night: '🌙' }[k]),
        re: rx({ morning: 'morning|mornings|mourning', afternoon: 'afternoon|noon|day', evening: 'evening|sunset', night: 'night|nights|nite|knight|tonight|dark|moon' }), run: k => sTime(k) },
      color: { list: Object.keys(G_COLOR), re: G_COLOR, max: 2, next: 'many', color: true, run(ks) { G.colors = ks; sLan(0); } },
      many: { num: true, noun: 'lanterns?|lantern|lights?|lamps?', next: 'weather', count(i) { sLan(i); } },
      weather: { list: ['sunny', 'rainy', 'cloudy', 'windy', 'snowy', 'hot', 'cold', 'rainbow'], repeat: true, max: 2, line: k => 'r_' + k, icon: k => emo(S_WEA[k]),
        re: rx({ sunny: 'sunny|sun|sonny', rainbow: 'rainbows?|rain bow', rainy: 'rainy|rain|raining|storm|stormy|wet', cloudy: 'cloudy|clouds?', windy: 'windy|wind|wendy', snowy: 'snowy|snow|snowing|snows', hot: 'hot|warm|summer', cold: 'cold|cool|code|winter', morning: 'morning', afternoon: 'afternoon', evening: 'evening', night: 'night|dark' }),
        prune: (g, h) => /\brain bow\b/.test(h) ? g.filter(k => k !== 'rainy') : g,
        run(k) { if (/^(morning|afternoon|evening|night)$/.test(k)) return sTime(k); sWeather(k); sAdd(k); } } } },

  /* ---------- 花間小舖：打扮仙人掌 ---------- */
  s4: { zh: '花間小舖', title: '打扮仙人掌', en: 'Dress the Cactus', what: '表情', done: '仙人掌好喜歡你！ The cactus loves you!', first: 'size', goals: [['📏', 'size'], ['🎨', 'color'], ['👒', 'wear'], ['😊', 'feel']],
    coll: ['happy', 'sad', 'angry', 'sleepy', 'surprised', 'silly', 'scared', 'shy'], cimg: k => pic('cac_' + k), unit: '種',
    scene: () => `<img class="sbg" src="${X('s4_bg')}" alt="">${npc('s4')}<div class="cac"><img class="pot" alt="" hidden><div class="cb z-mid"><div class="cm"><img class="cf" src="${X('cac_happy')}" alt=""></div></div></div>`,
    steps: {
      size: { list: ['big', 'small', 'tall', 'short'], next: 'color', line: k => 'r_' + k, icon: k => emo({ big: '🐘', small: '🐜', tall: '🦒', short: '🐢' }[k]), run: k => sSize(k),
        re: rx({ big: 'big|bigger|large|huge|pig|giant', small: 'small|smaller|little|tiny|mini', tall: 'tall|taller|high|toll', short: 'short|shorter|shot' }) },
      color: { list: Object.keys(G_COLOR), re: G_COLOR, max: 1, next: 'wear', color: true, run([c]) { const p = q$('.pot'); p.src = X('pot_' + c); p.hidden = false; q$('.cac').classList.add('potted'); again(p, 'plop'); } },
      wear: { list: ['hat', 'crown', 'bow', 'glasses', 'scarf', 'headphones'], max: 3, next: 'feel', line: k => 'r_' + k, icon: k => pic('wear_' + k), run: k => sWear(k),
        silly: { shoes: '👟', shoe: '👟', socks: '🧦', pants: '👖', dress: '👗', shirt: '👕', 't shirt': '👕', skirt: '👗', gloves: '🧤', watch: '⌚' },
        re: rx({ hat: 'hats?|caps?|had', crown: 'crowns?|king|queen|crow|clown', bow: 'bow|bows|bow tie|ribbon|boat|bowl', glasses: 'glasses|glass|sunglasses', scarf: 'scarf|scarves|scar', headphones: 'headphones?|head phones?|earphones?|music' }) },
      feel: { list: ['happy', 'sad', 'angry', 'sleepy', 'surprised', 'silly', 'scared', 'shy'], repeat: true, max: 2, line: k => 'r_' + k, icon: k => pic('cac_' + k),
        re: rx({ happy: 'happy|happily|hoppy|good|great|fine|okay|ok|so so|excited|glad|smile|smiling', sad: 'sad|said|bored|lonely|cry|crying|unhappy', angry: 'angry|mad|hungry', sleepy: 'sleepy|sleep|sleeping|tired', surprised: 'surprised?|surprise|wow', silly: 'silly|funny|crazy', scared: 'scared|afraid|scary', shy: 'shy|shine',
          big: 'big', small: 'small', tall: 'tall', short: 'short', hat: 'hat', crown: 'crown', bow: 'bow', glasses: 'glasses', scarf: 'scarf', headphones: 'headphones' }),
        neg: h => /\bnot (?:very |so |too )?(?:happy|good)\b/.test(h) ? ['sad'] : /\bnot (?:very |so |too )?(?:sad|angry)\b/.test(h) ? ['happy'] : null,
        run(k) {
          if (S_SIZE[k]) return sSize(k); if (S_WEAR[k]) return sWear(k);
          q$('.cf').src = X('cac_' + k); q$('.cm').className = 'cm'; void q$('.cm').offsetWidth; q$('.cm').classList.add('f-' + k); sAdd(k);
          gBurst({ happy: '❤️', sad: '💧', angry: '💢', sleepy: '💤', surprised: '❗', silly: '🤪', scared: '💦', shy: '🌸' }[k], 7);
        } } } },

  /* ---------- 怡心園：躲貓貓拍照 ---------- */
  s5: { zh: '怡心園', title: '躲貓貓拍照', en: 'Hide and Seek', what: '動物', done: '拍到一張好照片！ What a nice picture!', first: 'find', goals: [['🔍', 'find'], ['🤸', 'act'], ['📸', 'photo']],
    coll: ['cat', 'dog', 'bird', 'rabbit', 'frog', 'duck', 'squirrel', 'butterfly'], cimg: k => pic('pet_' + k), unit: '隻',
    scene: () => `<img class="sbg" src="${X('s5_bg')}" alt=""><div class="eyes">${[34, 52, 70, 87].map((x, i) => `<i style="left:${x}%;animation-delay:${i * .7}s">👀</i>`).join('')}</div><div class="pets"></div>${npc('s5')}<div class="flash"></div><div class="frame"><b>Tianwei ❤️</b></div>`,
    steps: {
      find: { list: ['cat', 'dog', 'bird', 'rabbit', 'frog', 'duck', 'squirrel', 'butterfly'], need: 3, max: 4, next: 'act', icon: k => pic('pet_' + k), silly: ANIMALS,
        re: rx({ cat: 'cats?|kitty|kitten|cap', dog: 'dogs?|doggy|puppy', bird: 'birds?|bert', rabbit: 'rabbits?|bunny|bunnies', frog: 'frogs?|fog', duck: 'ducks?|duke|dock', squirrel: 'squirrels?', butterfly: 'butterfly|butterflies|butter fly' }),
        run(k) { const [x, y] = S_PET[G.got.length % S_PET.length], d = document.createElement('div'); d.className = 'pet'; d.dataset.k = k; d.style.cssText = `left:${x}%;bottom:${y}%;z-index:${50 - y}`; d.innerHTML = `<img src="${X('pet_' + k)}" alt="">`; q$('.pets').append(d); const e = q$('.eyes i'); if (e) e.remove(); sAdd(k); },
        re2(k) { const p = q$(`.pet[data-k="${k}"] img`); p.className = ''; void p.offsetWidth; p.className = 'a-jump'; } },
      act: { list: Object.keys(G_ACT), re: G_ACT, repeat: true, max: 2, next: 'photo', me: k => 'a_' + k, line: k => 'r_' + k, icon: k => emo(G_ICON[k]), fin: /\b(?:photos?|pictures?|cheese|camera)\b/, finLabel: '📸 拍照 Take a picture',
        enter() { q$('.eyes').innerHTML = ''; },
        run(k) { qa$('.pet img').forEach((p, i) => setTimeout(() => { if (!p.isConnected || G.step !== 'act') return; p.className = ''; void p.offsetWidth; p.className = 'a-' + k; }, i * 110)); const fx = { sing: '🎵', sleep: '💤', eat: '🍎', fly: '✨', swim: '💦', dance: '🎶' }[k]; if (fx) gBurst(fx, 7); } },
      photo: { list: ['cheese'], any: 'cheese', re: rx({ cheese: 'cheese' }), icon: () => emo('🧀'), last: true,
        run() { qa$('.pet img').forEach(p => p.className = ''); again(q$('.flash'), 'on'); $('gStage').classList.add('shot'); } } } },

  /* ---------- 週六夜市：怪怪麵 ---------- */
  s6: { zh: '週六夜市', title: '煮怪怪麵', en: 'Crazy Noodles', what: '配料', done: '世界上只有一碗的麵！ One of a kind!', first: 'food', goals: [['🍜', 'food'], ['🌶️', 'hot'], ['😋', 'taste']],
    coll: ['egg', 'beef', 'fish', 'corn', 'tomato', 'mushroom', 'cheese', 'candy'], cimg: k => pic('food_' + k), unit: '種',
    scene: () => `<img class="sbg" src="${X('s6_bg')}" alt="">${npc('s6')}<div class="eater"><img class="face" src="${X('face_wait')}" alt=""><span class="fire"></span></div><div class="bowl"><img class="bw" src="${X('bowl')}" alt=""><div class="tops"></div></div>`,
    steps: {
      food: { list: ['egg', 'beef', 'fish', 'corn', 'tomato', 'mushroom', 'cheese', 'candy'], need: 3, max: 3, next: 'hot', silly: { ...ANIMALS, pork: '🥓', bacon: '🥓', shrimp: '🦐', carrot: '🥕', onion: '🧅', garlic: '🧄', potato: '🥔', broccoli: '🥦', pepper: '🫑', monster: '👾', shoe: '👟', sock: '🧦', rock: '🪨', book: '📕', flower: '🌻', car: '🚗', ball: '⚽', soap: '🧼', poop: '💩', robot: '🤖' }, icon: k => pic('food_' + k), sillyIn: true, put(e) { sTop(`<span>${e}</span>`); },
        re: rx({ egg: 'eggs?|ache', beef: 'beef|meat|meet|steak', fish: 'fish|fishes', corn: 'corns?|con', tomato: 'tomato|tomatoes|tomatos', mushroom: 'mushrooms?|mushroom', cheese: 'cheese|cheeses', candy: 'candy|candies' }),
        run(k) { sTop(`<img src="${X('food_' + k)}" alt="">`); sAdd(k); }, re2(k) { sTop(`<img src="${X('food_' + k)}" alt="">`); } },
      hot: { num: true, zero: true, noun: 'chil(?:i|ies|lies|li|e|es|is)|chilly|peppers?|hot', next: 'taste', emoji: '🌶️', count() { sTop('<span>🌶️</span>', true); },
        after(n) { const t = n === 0 ? 0 : n < 4 ? 1 : n < 8 ? 2 : 3; q$('.face').src = X(t > 1 ? 'face_hot' : 'face_yummy'); if (n) sFire(n); return 'h_' + t; } },
      taste: { list: ['yummy', 'hot', 'sour', 'sweet', 'cold', 'salty', 'yucky'], repeat: true, max: 2, me: k => 't_' + k, line: k => 'r_' + k, icon: k => pic('face_' + k),
        re: rx({ yummy: 'yummy|delicious|good|great|nice|tasty|love it|love this|like it|like this|wow|okay|ok|fine|so so|perfect|amazing', hot: 'hot|spicy|fire', sour: 'sour|sower|sauer', sweet: 'sweets?|suite', cold: 'cold|cool|ice|icy', salty: 'salty|salt', yucky: 'yucky|yuck|bad|terrible|awful|gross|strange|weird' }),
        neg: h => /\b(?:not (?:very |so |too )?(?:good|yummy|nice|delicious)|don't like)\b/.test(h) ? ['yucky'] : /\bnot (?:very |so |too )?(?:hot|spicy|yucky|bad|sour|salty)\b/.test(h) ? ['yummy'] : null,
        run(k) { q$('.face').src = X('face_' + k); again(q$('.eater'), 'bite'); q$('.fire').textContent = ''; if (k === 'hot') sFire(4); else gBurst({ yummy: '❤️', sour: '🍋', sweet: '🍬', cold: '❄️', salty: '🧂', yucky: '💫' }[k], 8); } } } }
};
const S_WEA = { sunny: '☀️', rainy: '🌧️', cloudy: '☁️', windy: '🍃', snowy: '❄️', hot: '🥵', cold: '🥶', rainbow: '🌈' };
const S_LAN = [[50, 15], [30, 14], [70, 14], [40, 33], [60, 33], [12, 12], [88, 12], [22, 32], [78, 32], [94, 30]];
const S_PET = [[46, 5], [64, 5], [82, 5], [55, 31], [73, 31], [91, 31], [95, 7], [38, 32]];
const S_SIZE = { big: 1, small: 1, tall: 1, short: 1 }, S_WEAR = { hat: 1, crown: 1, bow: 1, glasses: 1, scarf: 1, headphones: 1 };
const S_TOP = [[36, 30], [60, 27], [48, 38], [27, 40], [70, 40], [40, 22], [57, 44], [34, 46], [66, 20], [50, 26]];

/* ---------- 門口版：每站只說 3 句（後面還有人在排隊） ---------- */
if (DOOR) {
  Object.values(STN).forEach(g => Object.values(g.steps).forEach(st => { if (st.need) st.need = 1; }));      // 帶東西、找動物、加配料：說一樣就過
  const a = STN.s3.steps, b = STN.s4.steps;
  a.color.next = 'weather'; a.color.run = ks => { G.colors = ks; const run = G.run; for (let i = 0; i < 5; i++) setTimeout(() => { if (gLive(run)) sLan(i); }, i * 220); };      // 不問幾個燈籠
  b.size.next = 'wear'; b.size.run = k => { sSize(k); b.color.run(['orange']); };      // 不問花盆顏色
  STN.s3.goals = STN.s3.goals.filter(x => x[1] !== 'many'); STN.s4.goals = STN.s4.goals.filter(x => x[1] !== 'color');
}

/* ---------- 各站的小動作 ---------- */
function sTime(k) { const s = $('sScene'); s.className = s.className.replace(/\bt-\w+/g, '') + ' t-' + k; }
function sLan(i) { const l = q$(`.lan[data-i="${i}"]`); l.src = X('lan_' + G.colors[i % G.colors.length]); l.hidden = false; again(l, 'plop'); }
function sWeather(k) {
  const s = $('sScene'), w = q$('.wea'), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(''), R = Math.random;
  s.className = s.className.replace(/\bw-\w+/g, '') + ' w-' + k;
  w.innerHTML = { sunny: '<img class="wsun" src="img/g_sun.webp" alt="">', hot: '<img class="wsun huge" src="img/g_sun.webp" alt="">',
    cloudy: many(4, i => `<img class="wcl" style="left:${i * 25 - 4}%;top:${8 + (i % 2) * 13}%;animation-delay:${i * .15}s" src="img/g_cloud.webp" alt="">`),
    rainy: `<img class="wcl" style="left:14%;top:7%" src="img/g_cloud.webp" alt=""><img class="wcl" style="left:58%;top:10%" src="img/g_cloud.webp" alt="">` + many(46, () => `<i class="wr" style="left:${R() * 100}%;animation-delay:${-R()}s"></i>`),
    snowy: many(34, () => `<i class="ws" style="left:${R() * 100}%;animation-delay:${-R() * 6}s;font-size:${11 + R() * 17}px">❄</i>`),
    windy: many(16, () => `<i class="ww" style="top:${8 + R() * 75}%;animation-delay:${-R() * 2}s">🍃</i>`), cold: many(9, () => `<i class="ws" style="left:${R() * 100}%;animation-delay:${-R() * 6}s">❄</i>`), rainbow: '' }[k];
}
function sSize(k) { const c = q$('.cb'); c.className = 'cb z-' + k; again(q$('.cm'), 'plop'); }
function sWear(k) { const o = q$('.w-' + k); if (o) return again(o, 'plop'); if (/hat|crown/.test(k)) qa$('.w-hat,.w-crown').forEach(e => e.remove()); const i = document.createElement('img'); i.className = `wr0 w-${k} plop`; i.src = X('wear_' + k); i.alt = ''; q$('.cm').append(i); }
function sTop(html, chili) {
  const t = q$('.tops'), n = t.children.length, d = document.createElement('div'), [x, y] = chili ? [24 + Math.random() * 50, 18 + Math.random() * 28] : S_TOP[n % S_TOP.length];
  while (t.children.length > 14) t.firstChild.remove();
  d.className = 'top' + (chili ? ' ch' : ''); d.style.cssText = `left:${x}%;top:${y}%`; d.innerHTML = html; t.append(d); again(q$('.bw'), 'plop');
}
function sFire(n) { const f = q$('.fire'); f.textContent = '🔥'; f.style.setProperty('--f', .35 + n * .17); again(f, 'on'); }

/* ---------- 共用流程 ---------- */
const sSave = sid => { save.stations = save.stations || {}; return (save.stations[sid] = save.stations[sid] || { got: {}, plays: 0 }); };
function sAdd(k) { const g = sSave(G.sid); if (!g.got[k]) G.fresh.push(k); g.got[k] = (g.got[k] || 0) + 1; persist(); }
function sStart() {
  const run = ++G.run, g = G.game; gStop();
  Object.assign(G, { step: g.first, got: [], ok: {}, acts: 0, tries: 0, busy: false, pics: false, colors: [], fresh: [], run });
  $('gStage').className = 'gstage st'; $('gFx').innerHTML = ''; $('gBed').innerHTML = ''; $('gEnd').hidden = true; $('gUi').hidden = false; $('gSprite').hidden = true;
  $('sScene').className = 'sc-' + G.sid; $('sScene').innerHTML = g.scene(); if (g.init) g.init(); fReset();
  sGoals(); gAsk('q_' + g.first);
}
function sGoals() { $('gGoal').innerHTML = G.game.goals.map(([e, s]) => `<i class="${G.ok[s] ? 'ok' : ''}">${e}</i>`).join(''); }
function sUi() {
  const st = G.game.steps[G.step], list = st.num ? [...(st.zero ? [0] : []), 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : st.list;
  $('gCh').innerHTML = list.map(k => `<button data-k="${k}" ${G.busy ? 'disabled' : ''}>${st.num ? `<i class="e">${k}</i>` : st.color ? `<i style="background:${G_DOT[k]}"></i>` : st.icon(k)}<b class="${('' + k).length > 7 ? 'lg' : ''}">${st.num ? k ? G.T.num[k] : 'zero' : k}</b>${!st.num && zhOf(k) ? `<small>${zhOf(k)}</small>` : ''}</button>`).join('');
  $('gCh').querySelectorAll('button').forEach(b => b.onclick = () => gAnswer(b.dataset.k));
  $('gFin').hidden = !(st.repeat && G.acts > 0); $('gFin').textContent = st.finLabel || '🎉 完成 Finish';
}
// 「because」後面是理由，不是要帶的東西
const sWhat = x => x.split(' ').filter(y => y && !G_FILL.test(y)).join(' ');
const sHead = h => { const a = h.split(/\b(?:because|cause|so that|so|since|if|when)\b/)[0].trim(); return sWhat(a) ? a : h; };
// 開車：照學生說的順序一個一個做（stop, go, stop 就是三個動作）
//   改口：go fast, no, slow down → 只做 no 後面的
//   don't 只吃掉一個動作（don't go fast），再看有沒有改口（go slow）；沒有改口就做相反的：don't turn left → 直走
const S_DO = "go(?:es|ing)?|mov(?:e|ing)|driv(?:e|ing)|turn(?:s|ing)?|stop(?:s|ping)?|jump(?:s|ing)?|fly(?:ing)?|run|hurry|slow|fast|left|right|back";
const S_DNO = new RegExp(`(?<!\\bwhy )\\b(?:don't|do not|never|not|can't|cannot)(?: (?:you|want|need|like|to|please|let|it|be))* (${S_DO})\\b(?: (?:so|too|very|that|to|the|up|down|again))*(?: (faster|fast|quickly|quick|slowly|slower|slow|left|right|around|backwards?|back|away))?\\b(?: (?:or|nor) (?:(?:go|turn|to|the) )*(?:${S_DO}))*`, 'g');
function sDrive(h) {
  const x = h.replace(/\bno (?:more )?(?=(?:\w+ing|turns|jumps|stops)\b)/g, "don't ").replace(/\bleft (?=my|the|it|a|our)\b/g, ' ').replace(/\b(?:speed up|hurry up|go faster)\b/g, 'fast').replace(/\bslow(?:er)? down\b/g, 'slow').replace(/\b(?:start again|keep going|go (?:forward|straight|on|ahead))\b/g, 'go').replace(/\b(?:forwards?|straight)\b/g, 'go').replace(/\bback up\b/g, 'back').replace(/\bstand up\b/g, 'stop');
  const keys = t => {
    const re = G.game.steps.drive.re, a = [];
    for (const m of t.matchAll(new RegExp(Object.keys(re).map(k => `(?<${k}>${re[k].source})`).join('|'), 'g'))) a.push({ k: Object.keys(m.groups).find(k => m.groups[k]), w: m[0], i: m.index, e: m.index + m[0].length });
    const out = [];
    a.forEach((g, n) => {
      const nx = a[n + 1], near = nx && /^ (?:(?:to|the|very|so|too|really|more|a|little|bit) )*$/.test(t.slice(g.e, nx.i));
      if (g.w === 'up' && n) return;                                             // jump up
      if (near && ((g.k === 'go' && /fast|slow|back|turn/.test(nx.k)) || (g.k === 'turn' && nx.k === 'back'))) return;      // go fast、turn back 是一個動作
      if (g.k === 'jump' || out[out.length - 1] !== g.k) out.push(g.k);
      if (g.k === 'jump') { const c = /^ (?:up )?(twice|two times|2 times|three times|3 times)\b/.exec(t.slice(g.e)); for (let c2 = c ? (/^(?:three|3)/.test(c[1]) ? 2 : 1) : 0; c2; c2--) out.push('jump'); }
    });
    return out;
  };
  // 一段一段看：no、wait 後面是改口，用最後有指令的那一段
  const one = t => {
    let opp = '', ban = '', end = 0;
    const y = t.replace(S_DNO, (m, v, mod, at) => {
      if (mod && !/^(?:go|mov|driv|turn|run)/.test(v)) return ` ${mod} `.padEnd(m.length);      // not left, right
      const w = mod || v; end = at + m.length; ban = keys(w)[0];
      opp = /^(?:fast|quick|hurry)/.test(w) ? 'slow' : /^slow/.test(w) ? 'fast' : /^(?:go|mov|driv|run|away)/.test(w) ? 'stop' : 'go'; return ' '.repeat(m.length);
    });
    let got = keys(y);
    if (opp && !keys(y.slice(end)).length) { got = got.filter(k => k !== ban); if (!got.length || (opp !== 'go' && got[got.length - 1] !== opp)) got.push(opp); }      // go fast then don't go fast
    return got;
  };
  const ps = x.split(/\b(?:no|wait|sorry|i mean)\b/).map(one).filter(k => k.length);
  return ps.length ? ps[ps.length - 1].slice(0, 3) : [];
}
const S_SAME = { 'sun cream': 'sunscreen', tissues: 'tissue', 'toilet paper': 'tissue', 'mosquito spray': 'bug spray', charger: 'charger' };
// 帶東西、加配料：照說的順序，清單上和清單外的都收
function sParsePut(st, h) {
  const all = { ...G_SILLY, ...(st.silly || {}) }, take = x => {
    const got = gPick(st.re, x).map(k => { const m = st.re[k].exec(x); return { k, i: m.index, n: m[0].length }; });
    for (const k of Object.keys(all).sort((a, b) => b.length - a.length)) {
      const m = new RegExp(`\\b${k}s?\\b`).exec(x); if (!m || /^(?:food|noodles?)$/.test(k)) continue;
      if (Object.values(st.re).some(r => r.test(m[0])) || got.some(g => m.index < g.i + g.n && g.i < m.index + m[0].length)) continue;
      const one = k.replace(/s$/, ''); got.push({ k: 'silly:' + (S_SAME[k] || (all[one] ? one : k)), i: m.index, n: m[0].length });
    }
    // 用 and 連起來、清單上沒有的：tofu and corn
    x = x.replace(/\b(?:want|like|love|need|have|going) to\b/g, m => ' '.repeat(m.length)).split(/\b(?:to|for|which|that)\b/)[0];
    const ps = x.split(/\band\b/); let at = 0;
    if (ps.length > 1) for (const p of ps) { const w = sWhat(p); if (w && w.split(' ').length < 3 && !got.some(g => g.i >= at && g.i < at + p.length)) got.push({ k: 'gift:' + w, i: at, n: p.length }); at += p.length + 3; }
    return [...new Set(got.sort((a, b) => a.i - b.i).map(g => g.k))].slice(0, st.max);
  };
  const a = take(sHead(h)); return a.length ? a : take(h);
}
function sParse(step, text) {
  const st = G.game.steps[step], h = norm(text).replace(/\bnot zero\b/g, ' ').trim(); if (!h) return null;
  const pos = gNo(h, step);                          // 拿掉說「不要」的部分
  if (st.fin && G.acts && st.fin.test(pos) && !/\b(?:no|not|don't|never)\b.*\b(?:photos?|pictures?|cheese|camera)\b/.test(h)) return ['fin'];
  if (st.put) { const a = sParsePut(st, pos); return a.length ? a : null; }
  if (st.zero && /\bzero\b|\b(?:can't|cannot|don't|do not|never) (?:want |eat |like )?even\b|\b(?:can't|cannot) even\b/.test(h)) return ['0'];
  if (st.zero && pos !== h && new RegExp(`\\b(?:${G_NW})\\b`).test(pos)) return gNum(pos, st.noun);      // not three just one
  if (st.zero && !new RegExp(`\\b(?:${G_NW})\\b`).test(pos)) {      // 辣椒：不能吃辣＝0，不要太辣＝2
    if (/\b(?:0|zero|none|nothing)\b/.test(h)) return ['0'];
    if (!/\beven\b/.test(h) && /\b(?:not|don't|do not)\b(?: \w+){0,3} (?:too|so|very|that|a lot|many|much)\b/.test(h)) return ['2'];
    if (!/\b(?:no|not|don't|can't|cannot|never)\b/.test(h) && /\b(?:a little|a bit|mild)\b/.test(h)) return ['2'];
    if (/\b(?:can't|cannot|can not|don't|do not|not|never|no|hate|without)\b(?: \w+){0,3} (?:spic\w*|hot|chil\w*|peppers?)\b/.test(h)) return ['0'];
  }
  if (st.zero && new RegExp(`\\b(?:${G_NW})\\b`).test(h) && !new RegExp(`\\b(?:${G_NW})\\b`).test(pos)) return null;      // not five、can't eat three：再問一次
  if (st.num) { const n = /\b(?:don't|do not) know\b/.test(h) ? null : gNum((st.zero ? h : pos).replace(/\b(?:no|not|don't want)(?: any)? (?:chil\w*|peppers?|spicy|hot)\b/g, 'zero'), st.noun); if (n) return n; if (st.zero && !/\bknow\b/.test(h) && /\b(?:0|zero|no|not|none|don't (?:want|like))\b/.test(h)) return ['0']; }
  else {
    if (step === 'drive') { const d = sDrive(h); if (d.length) return d; }
    let got = step === 'drive' ? [] : gPick(st.re, pos);
    const neg = st.neg && !got.length && st.neg(h); if (neg) return neg;
    if (st.color && got.includes('rainbow')) return ['rainbow'];
    if (st.color && st.max > 1 && got.length > 2) return ['rainbow'];
    if (!got.length && st.any) return /\b(?:no|not|don't|never|can't|cannot|won't)\b/.test(h) && !sWhat(pos) ? null : [st.any];
    if (st.prune) got = st.prune(got, h);
    if (got.length) return got.slice(0, st.max || 1);
  }
  for (const k in st.odd || {}) if (st.odd[k][0].test(pos)) return ['silly:' + k];
  const all = { ...G_SILLY, ...(st.silly || {}) }, s = Object.keys(all).sort((a, b) => b.length - a.length).find(k => new RegExp(`\\b${k}s?\\b`).test(pos));
  return s ? ['silly:' + s] : null;
}
async function sDo(keys) {
  const run = G.run, live = () => gLive(run), step = G.step, st = G.game.steps[step]; G.busy = true; ding(true);
  const heard = $('gHeard').textContent; gUi(); $('gHeard').textContent = heard;
  const me = async id => { const x = gTx('me', id); if (x) { $('gTip').textContent = '💬 ' + x[0][0]; await gPlay(x[1]); } return live(); };
  if (keys[0] === 'fin') return sNext();
  if (st.put && keys.length > 1) {                              // 一次說好幾樣：一樣一樣收下
    const nu = keys.filter(k => !G.got.includes(k)).slice(0, DOOR ? st.max : st.need - G.got.length); if (!nu.length) { await gLine('again_' + step); if (live()) { G.busy = false; gUi(); } return; }
    for (const k of nu) {
      if (/^(?:silly|gift):/.test(k)) { const w = k.slice(6); st.put(k.startsWith('gift') ? '🎁' : (st.silly || {})[w] || G_SILLY[w]); fPose('laugh'); G.got.push(k); G.last1 = k; await gWait(500); if (!live()) return; }
      else { st.run(k); fAct(k, step); G.got.push(k); G.acts++; if (!await me(k)) return; }
    }
    if (G.got.length < st.need) return gAsk('more_' + step);
    G.ok[step] = 1; sGoals(); if (G.sid === 's6' && G.got.every(x => /^silly/.test(x))) { await gLine(fShow('monster')); if (!live()) return; }
    return sNext();
  }
  if (keys[0].startsWith('gift')) {                            // 不在清單上的東西，也收下
    if (G.got.includes(keys[0])) { await gLine('again_' + step); if (live()) { G.busy = false; gUi(); } return; }
    st.put('🎁'); G.got.push(keys[0]); fPose('laugh');
    if (G.got.length >= st.need) { G.ok[step] = 1; sGoals(); await gWait(700); if (live()) sNext(); return; }
    return gAsk('more_' + step);
  }
  if (st.put && G.got.includes(keys[0]) && keys[0].startsWith('silly:')) { await gLine('again_' + step); if (live()) { G.busy = false; gUi(); } return; }
  if (keys[0].startsWith('silly:')) {
    const w = keys[0].slice(6), odd = (st.odd || {})[w], e = odd ? odd[1] : (st.silly || {})[w] || G_SILLY[w];
    if (st.sillyIn) { st.put(e); if (!G.got.includes(keys[0])) G.got.push(keys[0]); } else fHead(e); if (st.sillyIn) { fPose('laugh'); fBoing(); }
    const full = st.sillyIn && G.got.length >= st.need;
    const mon = full && G.sid === 's6' && G.got.every(x => /^silly/.test(x));
    await gLine(mon ? fShow('monster') : odd ? odd[2] : full && step === 'pack' ? '' : step === 'pack' ? 'more_pack' : 'silly_' + step); if (!live()) return;
    if (full) { G.ok[step] = 1; sGoals(); return sNext(); }
    G.busy = false; gUi(); return;
  }
  if (st.num) {
    const many = +keys[0] > 10, n = Math.min(10, +keys[0]);
    if (many) { await gLine('many'); if (!live()) return; } else if (!await me('n_' + n)) return;
    for (let i = 0; i < n; i++) { st.count(i); $('gTip').textContent = (st.emoji || '🏮') + ' ' + G.T.num[i + 1]; ding(true); await gWait(i ? 330 : 420); if (!live()) return; }
    G.ok[step] = 1; sGoals(); G.chili = n;
    await gLine(st.after ? st.after(n) : 'n_' + n); if (!live()) return;
    return sNext();
  }
  if (st.color) {
    st.run(keys); G.ok[step] = 1; sGoals();
    if (!await me(gMix(keys))) return;
    await gLine('c_' + (keys.length > 1 ? 'mix' : keys[0])); if (!live()) return;
    return sNext();
  }
  const fresh = st.need ? keys.filter(k => !G.got.includes(k)) : keys;
  if (!fresh.length) { if (st.re2) st.re2(keys[0]); await gLine('again_' + step); if (live()) { G.busy = false; gUi(); } return; }
  for (const k of fresh) {
    const egg = fEgg(k, step); st.run(k); fAct(k, step); if (st.need) G.got.push(k); const main = !st.list || st.list.includes(k); if (main) G.acts++;      // 順便改大小、時間不算這一步完成
    if (st.need ? G.got.length >= st.need : main) G.ok[step] = 1; sGoals();
    if (!await me(st.me ? st.me(k) : k)) return;
    if (egg || st.line) { await gLine(egg ? fShow(egg) : st.line(k)); if (!live()) return; }
  }
  if (st.last) { await gWait(1300); if (live()) { G.busy = false; sFinish(); } return; }
  const once = DOOR && st.repeat && G.acts > 0; if (once) { await gWait(1200); if (!live()) return; }      // 門口版：做一次就往下
  if ((st.repeat && !once) || (st.need && G.got.length < st.need)) return gAsk('more_' + step);
  sNext();
}
function sNext() {
  const n = G.game.steps[G.step].next; if (!n) { G.busy = false; return sFinish(); }
  G.step = n; G.acts = 0; G.busy = true; const st = G.game.steps[n]; if (st.enter) st.enter(); return gAsk('q_' + n);
}
function sFin() { gStop(); player.pause(); ++G.run; sNext(); }                 // 「完成／拍照」按鈕：可以打斷正在播的話
async function sFinish() {
  const run = ++G.run, gm = G.game, g = sSave(G.sid); gStop(); G.busy = true; g.plays++; persist();
  const n = gm.coll.filter(k => g.got[k]).length, f = [...new Set(G.fresh)];
  $('gUi').hidden = true; $('gEnd').hidden = false; gBurst('🎉', 14);
  $('gEnd').innerHTML = `<b>🎉 ${gm.done}</b>
    <p>${f.length ? `新的${gm.what}：<b>${f.map(zhOf).join('、')}</b>！` : '又玩了一次，好棒！'}　找到 ${n}／${gm.coll.length} ${gm.unit}</p>
    <div class="gcol">${gm.coll.map(k => `<span class="${g.got[k] ? '' : 'q'}">${gm.cimg(k)}</span>`).join('')}</div>
    ${fEnd()}<p>${n < gm.coll.length ? '再玩一次，說說看別的！' : '全部找到了，好厲害！'}</p>
    ${jEnd()}`;
  jEndOn();
  await gLine('end'); if (gLive(run)) G.busy = false;
}

/* ---------- 六站的名稱和收集數 ---------- */
const hubInfo = sid => sid === 's2' ? { zh: '公路花園', title: '幫農夫救花', en: 'Save the Garden', n: Object.keys(gSave().sprites).length, bg: 'img/g_lush.webp' }
  : { ...STN[sid], n: STN[sid].coll.filter(k => sSave(sid).got[k]).length, bg: X(sid + '_bg') };
