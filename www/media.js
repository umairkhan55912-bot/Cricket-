/* Photos, logos, YouTube links and dates. Everything shown from the database is checked here. */
(function (root) {
  'use strict';
  const PHOTO = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/;
  const safePhoto = v => typeof v === 'string' && v.length < 90000 && PHOTO.test(v) ? v : '';

  /* Returns the 11-character video id from a YouTube link, or '' if it is not one. */
  function youtubeId(text) {
    const m = String(text || '').trim().match(
      /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|live\/|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i);
    return m ? m[1] : '';
  }
  /* A public Facebook video or live link (facebook.com, fb.watch). Returns a clean https link or ''. */
  function facebookUrl(text) {
    let u; try { u = new URL(String(text || '').trim()); } catch (e) { return ''; }
    const h = u.hostname.toLowerCase();
    if (u.protocol !== 'https:' || u.username || u.password) return '';
    if (!(h === 'fb.watch' || h === 'facebook.com' || h.endsWith('.facebook.com'))) return '';
    if (h !== 'fb.watch' && !/\/(videos?|watch|reel|reels|share\/[vr])\b|[?&]v=/.test(u.pathname + u.search)) return '';
    const out = u.href; return out.length < 400 ? out : '';
  }
  const facebookEmbed = url => 'https://www.facebook.com/plugins/video.php?show_text=false&width=560&href=' + encodeURIComponent(url);
  const safeId = v => /^[\w-]{11}$/.test(v || '') ? v : '';

  /* Shrinks a chosen picture to a small square so it fits in the free database. */
  function shrink(file, fit) {
    return new Promise((resolve, reject) => {
      const fail = () => reject(new Error('That picture could not be opened. Try a JPG or PNG.'));
      const reader = new FileReader();
      reader.onerror = fail;
      reader.onload = () => {
        const img = new Image();
        img.onerror = fail;
        img.onload = () => {
          const size = 192, c = document.createElement('canvas'); c.width = c.height = size;
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
          const k = (fit ? Math.min : Math.max)(size / img.width, size / img.height);
          const w = img.width * k, h = img.height * k;
          g.drawImage(img, (size - w) / 2, fit ? (size - h) / 2 : Math.min(0, (size - h) / 4), w, h);
          const out = c.toDataURL('image/jpeg', 0.78);
          safePhoto(out) ? resolve(out) : fail();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  const api0 = { locale: undefined };
  function when(iso) {
    const d = new Date(iso || '');
    return isNaN(d) ? '' : d.toLocaleString(api0.locale ? [api0.locale] : [], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  }

  const api = { safePhoto, youtubeId, facebookUrl, facebookEmbed, safeId, shrink, when, setLocale: l => { api0.locale = l; } };
  if (typeof module !== 'undefined') module.exports = api; else root.Media = api;
})(this);
