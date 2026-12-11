(function (root) {
  'use strict';
  // Web shop for characters and cabin decor (operations.html, #82 slice 3).
  // Reads published shop_items and the account's own users/{uid} (balance and
  // owned items); buys only through the existing purchaseRewardItem callable.
  const core = root.NudgeRewardShopCore;
  const doc = root.document;
  if (!core || !doc || doc.body?.dataset.page !== 'operations') return;
  const els = id => doc.getElementById(id);
  const container = els('shop-items-container');
  if (!container) return;

  const CATEGORIES = new Map([
    ['permanent', '常駐角色'], ['limited', '限時角色'],
    ['event_character', '活動角色'], ['decor', '小屋家具'],
  ]);
  const params = new URLSearchParams(root.location.search);
  const category = params.get('view') || root.location.hash.slice(1);
  const itemKey = params.get('item');
  // Opened from the cabin's 買家具: the way back is the cabin, not the store front.
  const fromCabin = params.get('from') === 'cabin';
  function shopUrl(category, key) {
    const query = new URLSearchParams({ view: category });
    if (key) query.set('item', key);
    if (fromCabin) query.set('from', 'cabin');
    return 'operations.html?' + query;
  }
  const EMPTY = {
    permanent: '目前沒有上架的常駐角色。',
    limited: '目前沒有限時角色。',
    event_character: '目前沒有活動角色。',
    decor: '家具目錄暫時無法讀取，請重新整理。',
  };
  const state = {
    tab: CATEGORIES.has(category) ? category : null,
    items: null,          // shop_items docs, null until loaded
    itemsError: false,
    catalog: null,
    uid: null,
    data: null,           // users/{uid}
    inFlight: core.createInFlight(),
    notes: new Map(),     // itemKey -> { text, tone }
  };

  function status(text) {
    const el = els('shopStatus');
    if (el) el.textContent = text;
  }

  function balance() {
    if (!state.data) return null;
    const coins = Number(state.data.disciplineCoins ?? 0);
    return Number.isSafeInteger(coins) ? coins : null;
  }

  function renderBalance() {
    const el = doc.querySelector('.store-purse strong');
    if (!el) return;
    const coins = balance();
    el.textContent = state.uid ? (coins == null ? '—' : String(coins)) : '—';
    el.dataset.count = coins == null ? '0' : String(coins);
    doc.querySelectorAll('[data-store-coins]').forEach(n => { n.textContent = el.textContent; });
  }

  function listings() {
    const unlocked = state.data?.unlockedAvatarItems;
    if (state.tab === 'decor') return state.catalog ? core.decorListings(state.catalog, unlocked) : null;
    if (!state.items) return null;
    return core.characterListings(state.items, Math.floor(Date.now() / 1000), unlocked)
      .filter(item => item.tab === state.tab);
  }

  function message(text) {
    const box = doc.createElement('div');
    box.className = 'shop-empty';
    box.textContent = text;
    return box;
  }

  function render() {
    renderBalance();
    if (!state.tab) return;
    container.textContent = '';
    const list = listings();
    if (list == null) {
      container.appendChild(message(state.tab !== 'decor' && state.itemsError ? '目前無法讀取正式商城資料，請確認網路後重新整理。' : '載入中…'));
      return;
    }
    if (itemKey) {
      const item = list.find(entry => entry.itemKey === itemKey);
      els('storeShelfTitle').textContent = item?.name || '找不到這件商品';
      if (item) container.appendChild(product(item));
      return;
    }
    if (!list.length) { container.appendChild(message(EMPTY[state.tab])); return; }
    for (const item of list) {
      const link = doc.createElement('a');
      link.className = 'store-item-link';
      link.href = shopUrl(state.tab, item.itemKey);
      const name = doc.createElement('span');
      name.textContent = item.name;
      const price = doc.createElement('small');
      price.textContent = item.owned ? '已擁有' : String(item.price) + ' 幣';
      link.append(imageFor(item), name, price);
      container.appendChild(link);
    }
  }

  function imageFor(item) {
    const image = doc.createElement('img');
    image.src = item.image;
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => { image.hidden = true; });
    return image;
  }

  function product(item) {
    const el = doc.createElement('article');
    el.className = 'store-item';
    el.dataset.itemKey = item.itemKey;
    const info = doc.createElement('div');
    info.className = 'store-item-info';
    if (item.owned) el.dataset.owned = '1';
    if (item.endTime) {
      const badge = doc.createElement('span');
      badge.className = 'expires-badge';
      badge.textContent = `限時到 ${new Date(item.endTime * 1000).toLocaleDateString('zh-TW')}`;
      info.appendChild(badge);
    }
    const tag = doc.createElement('span');
    tag.className = 'store-price';
    tag.textContent = item.owned ? '已擁有' : `${item.price} 幣`;
    const description = doc.createElement('p');
    description.className = 'store-desc';
    description.textContent = item.description;
    const button = doc.createElement('button');
    button.className = 'shop-btn w-btn';
    button.type = 'button';
    const look = core.buttonState(item, { signedIn: Boolean(state.uid), balance: balance(), busy: state.inFlight.has(item.itemKey) });
    button.textContent = look.label;
    // Short of coins: stay pressable so the shopkeeper can say how many are missing.
    button.disabled = look.disabled && look.reason !== 'balance';
    if (look.reason === 'balance') button.dataset.short = '1';
    button.addEventListener('click', () => {
      if (look.reason === 'balance') {
        const missing = item.price - balance();
        const link = doc.createElement('a');
        link.href = 'quests.html';
        link.textContent = '前往委託所';
        note.replaceChildren(`還差 ${missing} 枚自律幣。`, link);
        root.dispatchEvent(new root.CustomEvent('nudge-shop-short', { detail: { item, missing: item.price - balance() } }));
        return;
      }
      if (look.login) goLogin(); else buy(item, button);
    });
    const note = doc.createElement('p');
    note.className = 'shop-note';
    note.setAttribute('role', 'status');
    const saved = state.notes.get(item.itemKey);
    if (saved) { note.textContent = saved.text; note.dataset.tone = saved.tone; }
    const artwork = doc.createElement('figure');
    artwork.className = 'store-item-art';
    artwork.append(imageFor(item));
    info.append(tag, description, button, note);
    el.append(artwork, info);
    return el;
  }

  function goLogin() {
    try { root.localStorage.setItem('nudgePostLoginRedirect', shopUrl(state.tab, itemKey)); } catch { /* private mode */ }
    root.location.href = 'login.html';
  }

  async function buy(item, from) {
    if (!state.uid) { goLogin(); return; }
    if (!state.inFlight.start(item.itemKey)) return; // second press while sending
    // An answer that comes back after the account changed belongs to the old account: drop it.
    const own = generation;
    const stillMine = () => own === generation;
    state.notes.set(item.itemKey, { text: '正在兌換…', tone: '' });
    render();
    try {
      const fb = root.firebase;
      if (!fb?.apps?.length || typeof fb.app().functions !== 'function') throw Object.assign(new Error('sdk'), { code: 'unavailable' });
      const call = fb.app().functions('asia-east1').httpsCallable('purchaseRewardItem');
      const response = await call(core.purchaseCommand(item));
      const result = response?.data;
      if (!stillMine()) return;
      if (!core.validPurchaseResult(result, item)) throw Object.assign(new Error('mismatch'), { code: 'unknown' });
      // Show Cloud's answer right away; the users/{uid} listener confirms it.
      state.data = { ...state.data, disciplineCoins: result.disciplineCoins, unlockedAvatarItems: result.unlockedAvatarItems };
      const text = result.alreadyUnlocked
        ? '你已經擁有這個商品，沒有再次扣款。'
        : `兌換完成，用了 ${item.price} 自律幣。`;
      state.notes.set(item.itemKey, {
        text: item.kind === 'decor' ? `${text}可以到小屋擺放。` : text,
        tone: 'ok',
      });
      root.dispatchEvent(new root.CustomEvent('nudge-shop-purchase', { detail: { item, from, alreadyUnlocked: Boolean(result.alreadyUnlocked) } }));
    } catch (error) {
      if (!stillMine()) return;
      const failure = core.purchaseError(error);
      state.notes.set(item.itemKey, { text: failure.message, tone: 'bad' });
      root.dispatchEvent(new root.CustomEvent('nudge-shop-failed', { detail: { item, failure } }));
    } finally {
      state.inFlight.finish(item.itemKey);
      if (stillMine()) render();
    }
  }

  function selectTab(tab) {
    if (CATEGORIES.has(tab)) root.location.assign(shopUrl(tab));
  }
  root.NudgeRewardShop = Object.freeze({ selectTab, tab: () => state.tab, balance });
  if (state.tab) {
    doc.body.dataset.sectionView = itemKey ? 'product' : 'catalog';
    els('storeEntrance').hidden = true;
    els('storeShelf').hidden = false;
    els('storeScene').hidden = true;
    els('storeLedger').hidden = true;
    els('storeShelfTitle').textContent = CATEGORIES.get(state.tab);
    if (itemKey) {
      els('storeBack').href = shopUrl(state.tab);
      els('storeBack').textContent = '← 回' + CATEGORIES.get(state.tab);
    } else {
      els('storeBack').href = fromCabin ? 'cabin.html' : 'operations.html';
      els('storeBack').textContent = fromCabin ? '← 回小屋' : '← 回雜貨店';
    }
  }

  // ---------- data ----------
  root.fetch('assets/home/home_decor_catalog.json', { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then(catalog => { state.catalog = catalog; render(); })
    .catch(() => { state.catalog = { slots: [] }; render(); });

  let started = false;
  let unsubscribeUser = null;
  let generation = 0;
  function start() {
    const fb = root.firebase;
    if (started || !fb?.apps?.length) return;
    started = true;
    fb.firestore().collection('shop_items').where('status', '==', 'published').get()
      .then(snapshot => { state.items = snapshot.docs.map(d => ({ id: d.id, ...d.data() })); state.itemsError = false; })
      .catch(() => { state.items = null; state.itemsError = true; })
      .finally(render);
    fb.auth().onAuthStateChanged(user => {
      const own = ++generation;
      unsubscribeUser?.();
      unsubscribeUser = null;
      state.uid = user?.uid || null;
      state.data = null;
      state.notes.clear();
      state.inFlight.clear();
      status(user ? '選一件喜歡的，用自律幣兌換。' : '登入後才能用自律幣兌換。');
      render();
      if (!user) return;
      unsubscribeUser = fb.firestore().collection('users').doc(user.uid).onSnapshot(snap => {
        if (own !== generation) return;
        state.data = snap.exists ? snap.data() : {};
        render();
      }, () => {
        if (own !== generation) return;
        status('暫時無法讀取你的餘額，請確認網路後重新整理。');
      });
    });
  }
  doc.addEventListener('firebase-ready', start);
  root.addEventListener('pagehide', () => { ++generation; unsubscribeUser?.(); unsubscribeUser = null; });
  render();
  start();
})(typeof globalThis !== 'undefined' ? globalThis : this);
