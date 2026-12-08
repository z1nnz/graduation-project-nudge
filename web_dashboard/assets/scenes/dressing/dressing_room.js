(function (root) {
  'use strict';
  // Dressing room (J2) on profile.html: walk to the rack, pick one of the
  // characters you own and it is saved to your account, so the town, the App
  // and your name card all show the same person. The mirror shows who you are.
  // The name card keeps every original control and Cloud call.
  const doc = root.document;
  const room = root.NudgePageRoom;
  const A = root.NudgeAvatarLayers;
  if (!doc || !room || !A || doc.body.dataset.page !== 'profile') return;

  const BASE = 'assets/scenes/dressing/';
  const PLACES = {
    tall: { mirror: [0.64, 0.46, 0.24, 0.22], rack: [0.1, 0.56, 0.42, 0.1], start: [0.5, 0.84], mirrorSpot: [0.6, 0.74], rackSpot: [0.3, 0.74] },
    wide: { mirror: [0.66, 0.42, 0.08, 0.3], rack: [0.2, 0.55, 0.22, 0.15], start: [0.5, 0.86], mirrorSpot: [0.62, 0.78], rackSpot: [0.3, 0.8] },
  };
  const SERIES = ['星辰旅人', '星詠魔導', '焰心鬥士', '玫瑰學院', '月影忍者', '森語女神'];
  // Stage names match onboarding and lib/models/avatar_catalog.dart.
  const NAMES = ['星辰學徒', '星光魔導士', '星耀守護者', '星詠見習生', '星杖魔導士', '星穹大魔導',
    '焰心新星', '烈焰拳士', '赤龍焰姬', '玫瑰書生', '薔薇遊俠', '緋玫守護者',
    '月影見習忍', '月輪影步者', '蒼月隱曜忍', '森芽靈童', '森語祝福者', '森律女神'];
  const PAID_STARTERS = new Set([12, 15]);
  const STAGES = [['第一階', 0], ['第二階', 10000], ['第三階', 30000]];
  const ART = index => `assets/avatar/characters/character_${index}.webp`;
  const key = () => room.layout();
  const P = () => PLACES[key()] || PLACES.tall;

  const life = root.NudgeWorldLife?.attach(room, {
    // The mirror and the rack are props over the art: they move themselves.
    pieceNode: id => (id === 'mirror' ? mirrorImg : id === 'rack' ? rackImg : null),
    layouts: {
      tall: { rects: { mirror: PLACES.tall.mirror, rack: PLACES.tall.rack, card: [0.43, 0.37, 0.18, 0.1], shelf: [0.12, 0.29, 0.25, 0.2] }, spots: { mirror: PLACES.tall.mirrorSpot, rack: PLACES.tall.rackSpot }, start: PLACES.tall.start, floor: [0.64, 0.9], near: { fall: 'dust' } },
      wide: { rects: { mirror: PLACES.wide.mirror, rack: PLACES.wide.rack, card: [0.42, 0.39, 0.17, 0.13], shelf: [0.23, 0.34, 0.14, 0.2] }, spots: { mirror: PLACES.wide.mirrorSpot, rack: PLACES.wide.rackSpot }, start: PLACES.wide.start, floor: [0.72, 0.94], near: { fall: 'dust' } },
    },
    acts: {
      mirror: { face: 'up', anim: 'look', fx: 'pop', sfx: 'sparkle', after: api => { api.player()?.play('happy', { onEnd: () => api.player()?.play('idle') }); reflect?.play('happy'); root.setTimeout(() => reflect?.play('idle'), 900); } },
      rack: { face: 'up', fx: 'shake', sfx: 'open', after: () => openRack() },
      card: { face: 'up', anim: 'think', fx: 'lift', sfx: 'page', after: () => openCard() },
      shelf: { face: 'up', anim: 'read', fx: 'pull', sfx: 'page' },
    },
  });

  // ---- props on the art ----
  const make = (tag, cls) => { const n = doc.createElement(tag); n.className = cls; return n; };
  const mirrorImg = make('img', 'dr-prop dr-mirror');
  mirrorImg.src = BASE + 'mirror.png';
  mirrorImg.alt = '';
  const glass = make('span', 'dr-glass');
  const reflectNode = make('span', 'dr-reflect');
  glass.append(reflectNode);
  const rackImg = make('img', 'dr-prop dr-rack-art');
  rackImg.src = BASE + 'rack.png?v=2';
  rackImg.alt = '';
  room.frame.append(rackImg, glass, mirrorImg);
  const standIn = () => root.NudgeSpritePlayer.characterPlayer(reflectNode, 'companion', { animation: 'idle', size: 128 });
  let reflect = null;

  function place(n, r) {
    Object.assign(n.style, { left: r[0] * 100 + '%', top: r[1] * 100 + '%', width: r[2] * 100 + '%', height: r[3] * 100 + '%' });
  }
  function layout() {
    const p = P();
    place(mirrorImg, p.mirror);
    place(glass, [p.mirror[0] + p.mirror[2] * 0.18, p.mirror[1] + p.mirror[3] * 0.09, p.mirror[2] * 0.64, p.mirror[3] * 0.72]);
    place(rackImg, p.rack);
    const g = glass.getBoundingClientRect();
    // The whole figure fits the glass, mirrored.
    const size = Math.round(Math.min((g.height || 120) * 0.94, (g.width || 60) * 1.6));
    Object.assign(reflectNode.style, { position: 'absolute', left: '50%', bottom: '2%', width: size + 'px', height: size + 'px' });
    reflectNode.style.transform = 'translateX(-50%) scaleX(-1)';
    reflect ||= root.NudgeChosenCharacter ? root.NudgeChosenCharacter.sprite(reflectNode, standIn) : standIn();
  }

  // ---- the rack: the characters you own ----
  let rackPanel = null;
  const account = () => {
    const user = root.firebase?.apps?.length ? root.firebase.auth().currentUser : null;
    return user && !user.isAnonymous ? user : null;
  };
  /** Same rule as Cloud, which checks again before it saves. */
  function owned(data, index) {
    const start = index - (index % 3);
    const items = Array.isArray(data?.unlockedAvatarItems) ? data.unlockedAvatarItems : [];
    if (PAID_STARTERS.has(start) && !items.includes(`faceShape:${start}`)) return { ok: false, why: '到雜貨店兌換' };
    const need = STAGES[index % 3][1];
    const gained = Object.values(data?.avatarExperienceLedger || {}).reduce((sum, row) => sum + (Number(row?.[SERIES[start / 3]]) || 0), 0);
    return gained >= need ? { ok: true } : { ok: false, why: `還差 ${need - gained} 經驗值` };
  }
  async function openRack() {
    rackPanel?.remove();
    const panel = rackPanel = make('section', 'dr-rack w-parchment');
    panel.setAttribute('aria-label', '衣架：換角色');
    const note = make('p', 'dr-note');
    note.setAttribute('role', 'status');
    const rail = make('div', 'dr-rail');
    rail.setAttribute('role', 'listbox');
    rail.setAttribute('aria-label', '你的角色');
    rail.tabIndex = 0;
    const close = make('button', 'w-btn dr-close');
    close.type = 'button';
    close.textContent = '收起衣架';
    close.addEventListener('click', () => { panel.remove(); if (rackPanel === panel) rackPanel = null; room.object('rack')?.focus(); });
    panel.append(note, rail, close);
    room.stage.append(panel);
    close.focus();
    const user = account();
    if (!user) { note.textContent = '登入後可以換角色。'; return; }
    note.textContent = '正在打開衣架…';
    const ref = root.firebase.firestore().collection('users').doc(user.uid);
    let data;
    try { data = (await ref.get()).data(); } catch { note.textContent = '讀不到你的角色，請檢查網路後再試一次。'; return; }
    if (!panel.isConnected) return;
    let busy = false;
    function fill(message) {
      const worn = Number(data?.avatarProfile?.faceShapeIndex);
      note.textContent = message || '點一個角色就會換上，小鎮和手機都會一起換。';
      rail.textContent = '';
      for (let index = 0; index < 18; index++) {
        const state = owned(data, index);
        const b = make('button', 'dr-item');
        b.type = 'button';
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', String(index === worn));
        b.dataset.character = String(index);
        b.disabled = !state.ok;
        const pic = make('img', 'dr-item-pic');
        pic.src = ART(index);
        pic.alt = '';
        pic.loading = 'lazy';
        const name = make('span', 'dr-item-name');
        name.textContent = NAMES[index];
        const stage = make('span', 'dr-item-stage');
        stage.textContent = index === worn ? '穿著中' : state.ok ? STAGES[index % 3][0] : state.why;
        b.append(make('i', 'dr-hook'), pic, name, stage);
        b.addEventListener('click', () => wear(index));
        rail.append(b);
      }
      rail.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    async function wear(index) {
      if (busy || index === Number(data?.avatarProfile?.faceShapeIndex)) return;
      busy = true;
      note.textContent = '正在換上…';
      const keys = ['skinToneIndex', 'hairStyleIndex', 'hairColorIndex', 'eyeStyleIndex', 'eyebrowStyleIndex', 'mouthStyleIndex',
        'outfitStyleIndex', 'outfitColorIndex', 'accessoryIndex', 'backgroundColorIndex'];
      const before = data?.avatarProfile || {};
      const avatarProfile = Object.fromEntries(keys.map(k => [k, Number.isSafeInteger(before[k]) && before[k] >= 0 ? before[k] : 0]));
      Object.assign(avatarProfile, { faceShapeIndex: index, avatarIconIndex: index, useCustomImage: before.useCustomImage === true, customImagePath: before.customImagePath || null });
      try {
        const result = (await root.firebase.app().functions('asia-east1').httpsCallable('equipRewardAvatar')({
          avatarProfile, backgroundTheme: data?.backgroundTheme || 'softGlow', faceCatalogItemId: null, iconCatalogItemId: null,
          clientRequestId: `web-equip-${index}-${Date.now()}`, sourceSurface: 'web',
        })).data;
        if (result?.avatarProfile?.faceShapeIndex !== index) throw new Error('unconfirmed');
        data = { ...data, avatarProfile: result.avatarProfile };
        root.NudgeChosenCharacter?.set(index);
        life?.emote('player', 'star');
        room.announce?.(`換上了${NAMES[index]}`);
        fill(`換好了：${NAMES[index]}。`);
      } catch {
        fill('這次沒有換成功，請再試一次。');
      } finally { busy = false; }
    }
    fill();
  }

  function openCard() {
    const href = root.NudgeProfilePage?.hrefFor('card');
    if (href) root.location.href = href;
  }

  layout();
  root.addEventListener('resize', () => root.setTimeout(layout, 160));
  root.NudgeDressingRoom = Object.freeze({ openRack, openCard, life });
})(typeof globalThis !== 'undefined' ? globalThis : this);
