/* Share codes. A code holds the database address and the tournament id, using only
   letters, numbers, dot, dash and underscore so chat apps leave it unchanged. */
(function (root) {
  'use strict';
  function make(db, id) {
    return 'UKC1.' + btoa(db).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '.' + id;
  }
  /* Accepts a code, a link, a whole chat message, or the old version 1.0 link. */
  function read(text) {
    const s = String(text || '').replace(/[\s​-‏⁠﻿]+/g, '');
    let m = s.match(/UKC1\.([A-Za-z0-9_-]+)\.([a-f0-9]{24})/i);
    if (m) {
      try { return { db: atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), id: m[2].toLowerCase() }; }
      catch (e) { return null; }
    }
    m = s.replace(/%3A/gi, ':').replace(/%2F/gi, '/').match(/#\/w\/(https?:\/\/[a-z0-9.:-]+)\/([a-f0-9]{24})/i);
    return m ? { db: m[1].toLowerCase(), id: m[2].toLowerCase() } : null;
  }
  /* Explains what is wrong with text that could not be read. */
  function problem(text) {
    const s = String(text || '').trim();
    if (!s) return 'Paste the code first';
    if (/firebaseio\.com|firebasedatabase\.app|console\.firebase/i.test(s) && !/UKC1|#\/w\//i.test(s))
      return 'That is a Firebase address, not a share code. The organiser gets the code from the Share button.';
    if (/UKC1|#\/[wc]\//i.test(s)) return 'The code is incomplete. Copy the whole message and paste it again.';
    return 'That is not a share code. It starts with UKC1. The organiser gets it from the Share button.';
  }
  const api = { make, read, problem };
  if (typeof module !== 'undefined') module.exports = api; else root.Code = api;
})(this);
