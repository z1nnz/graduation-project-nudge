(function (root) {
  'use strict';
  const core = root.NudgeTownWindowCore;
  if (!core || root.document?.body?.dataset.page !== 'town') return;

  function open(href) {
    const path = core.windowPath(href, root.location.href);
    if (!path) return false;
    root.location.assign(path);
    return true;
  }

  // Existing shortcuts still call open(). Every facility now loads as its
  // own document, including bookmarks from the former window navigation.
  root.NudgeTownWindow = Object.freeze({ open });
  const previousWindow = core.pathFromHash(root.location.hash || '');
  const path = core.windowPath(previousWindow, root.location.href);
  if (path) root.location.replace(path);
})(typeof globalThis !== 'undefined' ? globalThis : this);
