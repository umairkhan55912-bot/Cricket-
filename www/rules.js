/* The database rules. Only the organiser's account may list tournaments for guests. */
(function (root) {
  'use strict';
  function make(uid) {
    const owner = "auth != null && ((!data.exists() && newData.child('owner').val() === auth.uid) || (data.child('owner').val() === auth.uid && (!newData.exists() || newData.child('owner').val() === auth.uid)))";
    const mine = "auth != null && auth.uid === $uid";
    return JSON.stringify({ rules: {
      tournaments: { $tid: { '.read': true, '.write': owner } },
      users: { $uid: { '.read': mine, '.write': mine } },
      featured: { '.read': true, $tid: { '.write': "auth != null && auth.uid === '" + String(uid).replace(/[^\w-]/g, '') + "'" } }
    } }, null, 2);
  }
  if (typeof module !== 'undefined') module.exports = { make }; else root.Rules = { make };
})(this);
