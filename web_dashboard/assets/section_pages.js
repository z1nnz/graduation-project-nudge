(function (root) {
  'use strict';

  const icons = {
    board: 'clipboard-list', shelf: 'book-open', create: 'plus', 'room-info': 'circle-help',
    table: 'armchair', clock: 'flame', door: 'mail', roster: 'users', manage: 'settings',
    window: 'sparkles', lamp: 'sparkles', notes: 'book-open', counter: 'mail', cubbies: 'book-open',
    letter: 'mail', sorter: 'mail', parcels: 'settings', presence: 'users', requests: 'mail',
    add: 'plus', fountain: 'map', mailbox: 'mail', benchR: 'users', benchL: 'users',
    seal: 'heart', banner: 'book-open', desk: 'book-open', map: 'map', request: 'mail',
    card: 'users', chalkboard: 'clipboard-list', book: 'map', install: 'plus', help: 'circle-help',
    demo: 'sparkles', devices: 'settings', achievements: 'sparkles', yearbook: 'book-open',
    log: 'book-open', bell: 'mail', keys: 'settings', guestbook: 'book-open', cards: 'heart',
  };

  function addIcon(node, name) {
    const doc = node.ownerDocument;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'section-page-icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    const use = doc.createElementNS(ns, 'use');
    use.setAttribute('href', `assets/town_icons.svg?v=2#${name}`);
    svg.append(use);
    node.append(svg);
  }

  function addBanner({ main, label, art, back }) {
    const doc = main.ownerDocument;
    const row = doc.createElement('header');
    row.className = 'section-page-header';
    if (art) row.style.setProperty('--section-scene', `url("${new URL(art, doc.baseURI).href}")`);
    back.classList.add('section-page-back');
    const title = doc.createElement('h2');
    title.textContent = label;
    row.append(back, title);
    main.prepend(row);
  }

  function mount({ main, entries, indexLabel, scene, art, keep = [], clear = [] }) {
    const doc = main.ownerDocument;
    const indexUrl = new URL(root.location.href);
    const { searchParams } = indexUrl;
    const requested = searchParams.get('view') || searchParams.get('open');
    searchParams.delete('view');
    searchParams.delete('open');
    for (const param of clear) searchParams.delete(param);
    indexUrl.hash = '';

    const sections = entries.flatMap(entry => {
      const nodes = entry.selector ? [...main.querySelectorAll(entry.selector)] : [];
      return entry.href || nodes.length ? [{ ...entry, nodes }] : [];
    });
    const selected = sections.find(entry => entry.id === requested && entry.nodes.length);
    const hrefFor = id => {
      const entry = sections.find(item => item.id === id);
      if (!entry) return null;
      if (entry.href) return entry.href;
      const target = new URL(indexUrl);
      target.searchParams.set('view', id);
      return target.href;
    };

    if (selected) {
      // Some pages keep a section in a popup: on its own page it has to be laid out in the open.
      for (const node of selected.nodes) {
        const popup = node.closest?.('dialog');
        if (!popup || popup === node || !main.contains(popup)) continue;
        popup.before(...[...popup.children].filter(child => !child.matches('form[method=dialog]')));
      }
      const retained = [
        ...selected.nodes,
        ...keep.flatMap(selector => [...main.querySelectorAll(selector)]),
      ];
      function showOnly(branch) {
        for (const child of branch.children) {
          if (retained.includes(child) || child.tagName === 'DIALOG' || child.matches?.('p[role=status]')) continue;
          if (retained.some(node => child.contains(node))) showOnly(child);
          else child.dataset.sectionHidden = '';
        }
      }
      showOnly(main);
      for (const node of selected.nodes) node.dataset.sectionContent = '';
      for (const entry of sections) {
        if (entry === selected) continue;
        for (const node of entry.nodes) {
          if (selected.nodes.some(parent => parent !== node && parent.contains(node))) {
            node.dataset.sectionHidden = '';
          }
        }
      }
      doc.body.dataset.sectionView = selected.id;

      const back = doc.createElement('a');
      back.href = indexUrl.href;
      back.textContent = '← ' + indexLabel;
      for (const node of selected.nodes) {
        for (const heading of node.querySelectorAll('h1, h2, h3')) {
          if (heading.textContent.trim() === selected.label) heading.hidden = true;
        }
      }
      addBanner({ main, label: selected.label, back, art });
      doc.title = selected.label + '｜Nudge';
    } else {
      const nav = doc.createElement('nav');
      nav.className = 'section-page-links';
      const indexTitle = indexLabel.replace(/^回/, '');
      nav.setAttribute('aria-label', indexTitle);
      const links = doc.createElement('ul');
      for (const entry of sections) {
        if (entry.linkOnIndex !== false) {
          const item = doc.createElement('li');
          const link = doc.createElement('a');
          link.href = hrefFor(entry.id);
          addIcon(link, entry.icon || icons[entry.id] || 'sparkles');
          link.dataset.sectionLink = entry.id;
          const label = doc.createElement('span');
          label.textContent = entry.label;
          link.append(label);
          item.append(link);
          links.append(item);
        }
        for (const node of entry.nodes) {
          if (!entry.keepOnIndex) node.dataset.sectionHidden = '';
        }
      }
      nav.append(links);
      if (scene && main.contains(scene)) {
        const directory = doc.createElement('div');
        directory.className = 'section-page-directory';
        const title = doc.createElement('h2');
        title.className = 'section-page-directory-title';
        title.textContent = indexTitle;
        const hudTitle = doc.querySelector('.w-hud h1');
        if (hudTitle?.textContent.trim() === indexTitle) hudTitle.classList.add('section-page-repeated-title');
        scene.classList.add('section-page-scene');
        directory.append(title, scene, nav);
        main.prepend(directory);
      } else {
        main.prepend(nav);
      }
    }

    return { hrefFor, selected: selected?.id };
  }

  root.NudgeSectionPages = Object.freeze({ mount, addBanner });
})(typeof globalThis !== 'undefined' ? globalThis : this);
