const test = require('node:test'), assert = require('node:assert'), C = require('../www/code.js');
const id = '0123456789abcdef01234567';
for (const db of ['https://abc-default-rtdb.firebaseio.com', 'https://abc-default-rtdb.asia-southeast1.firebasedatabase.app']) {
  test('codes and links are understood: ' + db, () => {
    const code = C.make(db, id), want = { db, id };
    const old = `#/w/${encodeURIComponent(db)}/${id}`;
    for (const text of [code, `  ${code}\n`, `Watch Cup live. Code: ${code}`, `https://me.github.io/live/#/c/${code}`,
      code.slice(0, 20) + ' \n' + code.slice(20), code + '​', old, decodeURIComponent(old), 'https://x.web.app/' + old])
      assert.deepStrictEqual(C.read(text), want, text);
  });
}
test('wrong text is rejected with a reason', () => {
  for (const text of ['', 'Winter Cup', 'https://abc.firebaseio.com', C.make('https://abc.firebaseio.com', id).slice(0, -5)]) {
    assert.strictEqual(C.read(text), null, text); assert.ok(C.problem(text));
  }
});
