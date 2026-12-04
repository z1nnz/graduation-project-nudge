(function (root) {
  'use strict';
  // Pet house (J3): a warm room behind the cabin. Walk to a pet to pick
  // it, fill the bowl with a treat, pat it on the cushion, read the growth
  // board. Choice stays on this device; growth reads existing completed
  // focus minutes only; treats and pats change no numbers.
  const doc = root.document;
  const Pets = root.NudgePets;
  if (!doc || !Pets || !root.NudgeSceneRoom) return;

  // The house, bowl, cushion and growth board are painted into the room.
  // `pet` is where the chosen pet's feet rest; `size` is its frame width.
  const LAYOUTS = {
    wide: {
      art: 'assets/scenes/pet_house/room_wide.webp', aspect: 1.5, npcAt: [0.88, 0.7], size: 0.17,
      rects: {
        house: [0.17, 0.34, 0.16, 0.23], bowl: [0.06, 0.74, 0.14, 0.12], cushion: [0.79, 0.73, 0.14, 0.13],
        board: [0.695, 0.29, 0.11, 0.28], pick_owl: [0.29, 0.6, 0.11, 0.17], pick_fox: [0.435, 0.6, 0.11, 0.17],
        pick_slime: [0.58, 0.6, 0.11, 0.17],
      },
      pet: { rest: [0.49, 0.77], bowl: [0.235, 0.84], cushion: [0.86, 0.8] },
      spots: { pick_owl: [0.345, 0.93], pick_fox: [0.49, 0.95], pick_slime: [0.635, 0.93], house: [0.25, 0.68], board: [0.75, 0.68], bowl: [0.34, 0.95], cushion: [0.74, 0.92] },
      skyRect: [0, 0, 0, 0], floor: [0.62, 0.96], start: [0.5, 0.95],
    },
    tall: {
      art: 'assets/scenes/pet_house/room_tall.webp', aspect: 2 / 3, npcAt: [0.84, 0.6], size: 0.34,
      rects: {
        house: [0.13, 0.32, 0.24, 0.19], bowl: [0.13, 0.78, 0.24, 0.09], cushion: [0.63, 0.78, 0.24, 0.09],
        board: [0.67, 0.25, 0.14, 0.25], pick_owl: [0.18, 0.58, 0.2, 0.11], pick_fox: [0.4, 0.58, 0.2, 0.11],
        pick_slime: [0.62, 0.58, 0.2, 0.11],
      },
      pet: { rest: [0.5, 0.69], bowl: [0.42, 0.85], cushion: [0.75, 0.825] },
      spots: { pick_owl: [0.28, 0.82], pick_fox: [0.5, 0.84], pick_slime: [0.72, 0.82], house: [0.26, 0.59], board: [0.7, 0.59], bowl: [0.56, 0.95], cushion: [0.56, 0.9] },
      skyRect: [0, 0, 0, 0], floor: [0.56, 0.96], start: [0.5, 0.95],
    },
  };

  let overlay = null;
  let scrollBack = 0;

  function open() {
    if (overlay) return;
    // The room sizes itself from its distance to the top of the page; this
    // overlay is fixed, so open it with the page at the top (and go back).
    scrollBack = root.scrollY || 0;
    root.scrollTo?.(0, 0);
    overlay = doc.createElement('div');
    overlay.className = 'ph-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '寵物小屋');
    const bar = doc.createElement('div');
    bar.className = 'ph-bar';
    const back = doc.createElement('button');
    back.type = 'button';
    back.className = 'w-btn';
    back.textContent = '← 回小屋';
    back.addEventListener('click', close);
    const title = doc.createElement('h2');
    title.textContent = '寵物小屋';
    const growth = doc.createElement('span');
    growth.className = 'w-chip is-wait';
    growth.id = 'petGrowthChip';
    growth.textContent = '讀取中…';
    bar.append(back, title, growth);
    const host = doc.createElement('div');
    host.className = 'ph-host';
    overlay.append(bar, host);
    doc.body.append(overlay);
    doc.body.classList.add('ph-open');

    let minutes = null;
    let stage = Pets.cachedStage();
    let choice = Pets.loadChoice();
    const name = id => Pets.speciesInfo(id)?.name || '寵物';
    let life = null;
    const say = (lines, actions) => (life ? life.say(lines, actions) : room.say(lines, actions));

    const room = root.NudgeSceneRoom.mount({
      host, title: '寵物小屋', npc: 'sprout', npcSize: 112,
      layouts: LAYOUTS,
      greeting: () => [choice ? `${name(choice.species)}今天也很有精神！` : '這三個小傢伙在等一個家，走過去看看誰跟你最合得來？'],
      tips: ['點心只是一起玩，不會改變任何數字。', '專注分鐘累積起來，寵物就會慢慢長大。', '摸摸牠，牠會撒嬌喔。'],
      objects: [
        { id: 'house', label: '寵物屋', hint: '換一隻寵物', onSelect: () => (choice ? say([`這是${name(choice.species)}的家。想換一隻陪你嗎？`], Pets.MANIFEST.species.filter(x => x.id !== choice.species).map(x => ({ label: `換成${x.name}`, onSelect: () => choose(x.id) }))) : say(['先在地毯上挑一隻吧！'])) },
        { id: 'bowl', label: '飯碗', hint: '放一塊點心', onSelect: () => treat() },
        { id: 'cushion', label: '坐墊', hint: '摸摸牠', onSelect: () => pat() },
        { id: 'board', label: '成長板', hint: '牠長大了多少', onSelect: (_, r) => r.openPanel({ title: '成長板', content: board(), from: r.object('board') }) },
        ...Pets.MANIFEST.species.map(s => ({
          id: `pick_${s.id}`, label: s.name, hint: '就是牠了嗎？',
          onSelect: () => say([`${s.name}歪著頭看你，好像在問「要帶我回家嗎？」`], [{ label: `帶${s.name}回家`, onSelect: () => choose(s.id) }]),
        })),
      ],
    });
    life = root.NudgeWorldLife?.attach(room, {
      layouts: LAYOUTS,
      acts: {
        bowl: { anim: 'snack', fx: 'pop', sfx: 'coin', face: 'up' },
        cushion: { anim: 'sit', fx: 'pop', face: 'down' },
        board: { fx: 'pop', face: 'up', anim: 'think' },
        house: { fx: 'shake', face: 'up', anim: 'wave' },
        pick_owl: { face: 'up', anim: 'wave' }, pick_fox: { face: 'up', anim: 'wave' }, pick_slime: { face: 'up', anim: 'wave' },
      },
      pet: false,
      // Pets are sprites over the art; the furniture is painted in.
      pieceNode: id => pets[id.replace(/^pick_/, '')]?.node || null,
    });

    const pets = {};
    let petAt = 'rest';
    const petSize = () => Math.max(96, Math.round((room.frame.clientWidth || 600) * LAYOUTS[room.layout()].size));
    const makePlayer = id => Pets.player(pets[id].sprite, { species: id, stage, size: petSize() });
    for (const s of Pets.MANIFEST.species) {
      const n = doc.createElement('span');
      n.className = 'ph-pet';
      n.dataset.species = s.id;
      const sprite = doc.createElement('span');
      const head = doc.createElement('i');
      head.className = 'ph-head';
      n.append(sprite, head);
      room.frame.append(n);
      pets[s.id] = { node: n, sprite, head };
      pets[s.id].player = makePlayer(s.id);
    }
    function layoutPets() {
      const L = LAYOUTS[room.layout()];
      for (const { id } of Pets.MANIFEST.species) {
        const r = L.rects[`pick_${id}`];
        const mine = choice?.species === id;
        const at = mine ? L.pet[petAt] : [r[0] + r[2] / 2, r[1] + r[3]];
        const { node } = pets[id];
        node.dataset.stage = stage;
        node.hidden = Boolean(choice && !mine);
        Object.assign(node.style, { left: `${at[0] * 100}%`, top: `${at[1] * 100}%`, zIndex: String(Math.round(at[1] * 100)) });
      }
      // Once a pet lives here, the rug signs go; the house offers a change.
      overlay?.classList.toggle('has-pet', Boolean(choice));
    }
    function board() {
      const sec = doc.createElement('div');
      sec.className = 'ph-board-panel';
      const lvl = Pets.MANIFEST.stageNames.indexOf(stage);
      const sp = choice?.species || 'owl';
      const stars = [0, 1, 2].map(i => `<span class="ph-star ${i <= lvl ? 'is-on' : ''}" aria-hidden="true"></span>`).join('');
      const rows = Pets.MANIFEST.stageNames.map((st, i) => `<li class="${i <= lvl ? 'is-done' : ''}"><span class="ph-mini" data-species="${sp}" data-stage="${st}"></span>${Pets.stageName(sp, st)}<small>${i === 0 ? '一開始' : `專注 ${i === 1 ? Pets.MANIFEST.growth.teen : Pets.MANIFEST.growth.adult} 分鐘`}</small></li>`).join('');
      sec.innerHTML = `<p class="ph-stars">${stars}</p><ol class="ph-stages">${rows}</ol>`
        + `<p class="w-muted">${minutes == null ? '讀取中…' : `專注共 ${minutes} 分鐘${Pets.toNext(minutes) ? `，再 ${Pets.toNext(minutes)} 分鐘長大。` : '，已經長到最大了！'}`}</p>`
        + '<p class="w-muted">只計算你自己完成的專注；寵物不會發經驗值或自律幣。</p>';
      return sec;
    }
    function choose(species) {
      choice = Pets.saveChoice(species);
      const p = pets[species];
      p.player.play('happy', { onEnd: () => p.player.play('idle') });
      life?.emote(p.head, 'heart');
      petAt = 'rest';
      layoutPets();
      room.announce?.(`${name(species)}成為你的寵物了，會跟著你在小屋和小鎮散步。`);
    }
    function treat() {
      if (!choice) { say(['先選一隻寵物，牠才會來吃點心喔。']); return; }
      const p = pets[choice.species];
      petAt = 'bowl';
      layoutPets();
      p.player.play('happy', { onEnd: () => p.player.play('idle') });
      life?.emote(p.head, 'heart');
      room.announce?.('喀滋喀滋，牠吃得好開心。點心只是互動，不會改變任何數字。');
    }
    function pat() {
      if (!choice) { say(['坐墊上還沒有人，先挑一隻寵物吧。']); return; }
      const p = pets[choice.species];
      petAt = 'cushion';
      layoutPets();
      p.player.play('cuddle');
      life?.emote(p.head, 'heart');
      root.setTimeout(() => p.player.play('sleep'), 3200);
    }
    for (const [id, p] of Object.entries(pets)) {
      p.node.addEventListener('click', () => (choice?.species === id ? pat() : room.object(`pick_${id}`)?.click()));
    }

    layoutPets();
    let shown = petSize();
    const resize = () => root.setTimeout(() => {
      if (petSize() !== shown) {
        shown = petSize();
        for (const { id } of Pets.MANIFEST.species) { pets[id].player.destroy(); pets[id].player = makePlayer(id); }
      }
      layoutPets();
    }, 140);
    root.addEventListener('resize', resize);

    // Growth: existing Cloud records only.
    const auth = root.firebase?.auth?.();
    const unsub = auth?.onAuthStateChanged?.(async user => {
      if (!user) { growth.textContent = '登入後讀取成長'; return; }
      try {
        minutes = await Pets.loadFocusMinutes(root.firebase.firestore(), user.uid);
        const next = Pets.stageFor(minutes);
        if (next !== stage) {
          stage = next;
          Pets.cacheStage(stage);
          for (const s of Pets.MANIFEST.species) {
            pets[s.id].player.destroy();
            pets[s.id].player = makePlayer(s.id);
          }
        }
        growth.className = 'w-chip';
        growth.textContent = `✓ 專注 ${minutes} 分`;
        layoutPets();
      } catch {
        growth.className = 'w-chip is-alert';
        growth.textContent = '讀不到成長';
      }
    });

    overlay._close = () => {
      unsub?.();
      root.removeEventListener('resize', resize);
      life?.destroy();
      for (const p of Object.values(pets)) p.player.destroy();
      room.destroy();
    };
    back.focus();
  }

  function close() {
    if (!overlay) return;
    overlay._close?.();
    overlay.remove();
    overlay = null;
    doc.body.classList.remove('ph-open');
    root.scrollTo?.(0, scrollBack);
    if (root.location.hash === '#pets') root.history.replaceState(null, '', root.location.pathname);
    doc.getElementById('petHouseOpen')?.focus();
  }

  root.NudgePetHouse = Object.freeze({ open, close, LAYOUTS });
  doc.getElementById('petHouseOpen')?.addEventListener('click', open);
  doc.addEventListener('keydown', e => { if (e.key === 'Escape' && overlay && !doc.querySelector('.room-panel[open]')) close(); });
  if (root.location.hash === '#pets') open();
})(typeof globalThis !== 'undefined' ? globalThis : this);
