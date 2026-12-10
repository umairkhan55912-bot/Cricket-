/* Drawn artwork: the stadium night scene and the Cricket Live Pro emblem. Original illustrations, no league logos. */
(function (root) {
  'use strict';
  const stadium = () => `<svg class="stadium" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b1f"/><stop offset=".55" stop-color="#0d2a55"/><stop offset="1" stop-color="#14507a"/></linearGradient>
      <radialGradient id="gl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff7cf" stop-opacity=".95"/><stop offset="1" stop-color="#fff7cf" stop-opacity="0"/></radialGradient>
      <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c8a4a"/><stop offset="1" stop-color="#0c5a30"/></linearGradient>
    </defs>
    <rect width="400" height="260" fill="url(#sk)"/>
    <g fill="#fff" opacity=".7"><circle cx="40" cy="30" r="1"/><circle cx="120" cy="18" r="1.2"/><circle cx="210" cy="26" r=".9"/><circle cx="300" cy="14" r="1.1"/><circle cx="360" cy="40" r="1"/><circle cx="170" cy="48" r=".8"/></g>
    <g><circle cx="70" cy="70" r="46" fill="url(#gl)"/><circle cx="330" cy="70" r="46" fill="url(#gl)"/>
      <g fill="#e8eefc"><rect x="62" y="64" width="16" height="9" rx="2"/><rect x="322" y="64" width="16" height="9" rx="2"/></g>
      <g stroke="#2a3a63" stroke-width="3"><path d="M70 73v70M330 73v70"/></g></g>
    <path d="M0 150Q200 96 400 150V260H0Z" fill="#101c3d"/>
    <g fill="#1d2f5e" opacity=".9"><path d="M0 150Q200 98 400 150L400 168Q200 118 0 168Z"/></g>
    <g fill="#f5b825" opacity=".55"><circle cx="40" cy="150" r="1.6"/><circle cx="70" cy="142" r="1.6"/><circle cx="105" cy="136" r="1.6"/><circle cx="140" cy="132" r="1.6"/><circle cx="260" cy="132" r="1.6"/><circle cx="295" cy="136" r="1.6"/><circle cx="330" cy="142" r="1.6"/><circle cx="360" cy="150" r="1.6"/><circle cx="190" cy="128" r="1.6"/><circle cx="215" cy="128" r="1.6"/></g>
    <ellipse cx="200" cy="215" rx="230" ry="62" fill="url(#gr)"/>
    <ellipse cx="200" cy="215" rx="150" ry="38" fill="none" stroke="#ffffff55" stroke-width="1.5" stroke-dasharray="4 4"/>
    <path d="M186 188h28l12 52h-52z" fill="#d9c28a"/><g stroke="#fff" stroke-width="1.5"><path d="M190 200h20M188 232h24"/></g>
    <g stroke="#f4f4f4" stroke-width="2"><path d="M194 196v-9M200 196v-9M206 196v-9"/></g>
  </svg>`;
  const emblem = size => `<svg class="emblem" width="${size || 64}" height="${size || 64}" viewBox="0 0 100 100" role="img" aria-label="Cricket Live Pro">
    <defs><linearGradient id="eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd35a"/><stop offset="1" stop-color="#f08a1c"/></linearGradient></defs>
    <circle cx="50" cy="50" r="46" fill="#0b1f4a" stroke="url(#eg)" stroke-width="5"/>
    <circle cx="50" cy="50" r="27" fill="#d7263d"/><path d="M26 42c14 8 34 8 48 0M26 58c14-8 34-8 48 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="3 3"/>
    <path d="M18 78L82 22" stroke="url(#eg)" stroke-width="5" stroke-linecap="round" opacity=".0"/>
    <circle cx="78" cy="24" r="6" fill="#2bd37b"/></svg>`;
  root.Art = { stadium, emblem };
})(window);
