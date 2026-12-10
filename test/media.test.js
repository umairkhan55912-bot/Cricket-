const test = require('node:test'), assert = require('node:assert'), M = require('../www/media.js');
test('YouTube links are recognised, other text is not', () => {
  for (const u of ['https://youtu.be/dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/live/dQw4w9WgXcQ?si=abc',
    'https://m.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ', 'youtube.com/shorts/dQw4w9WgXcQ']) assert.strictEqual(M.youtubeId(u), 'dQw4w9WgXcQ', u);
  for (const u of ['', 'javascript:alert(1)', 'https://evil.com/youtu.be/dQw4w9WgXcQ', 'https://youtube.com/watch?v=short', '"><img src=x>'])
    assert.strictEqual(M.youtubeId(u), '', u);
});
test('only small inline JPG or PNG pictures are shown', () => {
  assert.ok(M.safePhoto('data:image/jpeg;base64,AAAA'));
  for (const v of ['https://x/y.png', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,AA" onerror="x', 5, null]) assert.strictEqual(M.safePhoto(v), '');
});
