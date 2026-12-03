(function (root) {
  'use strict';

  function mount({ main, entries, indexLabel, keep = [], clear = [] }) {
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
      const retained = [
        ...selected.nodes,
        ...keep.flatMap(selector => [...main.querySelectorAll(selector)]),
      ];
      function showOnly(branch) {
        for (const child of branch.children) {
          if (retained.includes(child) || child.tagName === 'DIALOG') continue;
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

      const row = doc.createElement('div');
      row.className = 'section-page-header';
      const back = doc.createElement('a');
      back.className = 'section-page-back';
      back.href = indexUrl.href;
      back.textContent = '← ' + indexLabel;
      row.append(back);
      const hasTitle = selected.nodes.some(node =>
        [...node.querySelectorAll('h1, h2, h3')].some(
          heading => !heading.hidden && heading.textContent.trim() === selected.label,
        ),
      );
      if (!hasTitle) {
        const title = doc.createElement('h2');
        title.textContent = selected.label;
        row.append(title);
      }
      main.prepend(row);
      doc.title = selected.label + '｜Nudge';
    } else {
      const nav = doc.createElement('nav');
      nav.className = 'section-page-links';
      nav.setAttribute('aria-label', indexLabel);
      const links = doc.createElement('ul');
      for (const entry of sections) {
        if (entry.linkOnIndex !== false) {
          const item = doc.createElement('li');
          const link = doc.createElement('a');
          link.href = hrefFor(entry.id);
          link.textContent = entry.label;
          item.append(link);
          links.append(item);
        }
        for (const node of entry.nodes) {
          if (!entry.keepOnIndex) node.dataset.sectionHidden = '';
        }
      }
      nav.append(links);
      main.prepend(nav);
    }

    return { hrefFor, selected: selected?.id };
  }

  root.NudgeSectionPages = Object.freeze({ mount });
})(typeof globalThis !== 'undefined' ? globalThis : this);
