/* Bücherregal – alles bleibt auf dem Gerät */
const $ = s => document.querySelector(s);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const euro = n => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const zahlDe = n => n.toLocaleString('de-DE');
const heuteIso = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const datum = s => s ? s.split('-').reverse().join('.') : '';
const I = {
  regal: '<path d="M4 4v16M9 4v16M14 5l5 14M4 20h16M4 4h5"/>', luecke: '<path d="M5 4v16M19 4v16"/><path d="M12 5v2M12 11v2M12 17v2"/>',
  scan: '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M12 9v6M16 9v6"/>', plus: '<path d="M12 5v14M5 12h14"/>', mehr: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>',
  kamera: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  zu: '<path d="M6 6l12 12M18 6 6 18"/>', teil: '<path d="M12 15V4M8 7l4-4 4 4M5 13v7h14v-7"/>', lupe: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>', stift: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', stapel: '<path d="M5 5h14v4H5zM5 10h14v4H5zM5 15h14v4H5z"/>'
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ---------- Speicher ---------- */
let db, B = new Map(), R = new Map(), S = { personen: ['Ich', 'Partner'], ansicht: 'ruecken', serie: false };
const bilder = new Map();
const auf = () => new Promise((ok, no) => { const r = indexedDB.open('buecherregal', 1); r.onupgradeneeded = () => ['buch', 'reihe', 'bild', 'kv'].forEach(n => r.result.createObjectStore(n)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const alleAus = n => new Promise((ok, no) => { const m = new Map(), r = db.transaction(n).objectStore(n).openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(m); m.set(c.key, c.value); c.continue(); }; r.onerror = () => no(r.error); });
const schreib = f => new Promise((ok, no) => { const t = db.transaction(['buch', 'reihe', 'bild', 'kv'], 'readwrite'); f(n => t.objectStore(n)); t.oncomplete = ok; t.onerror = t.onabort = () => { toast('Speichern hat nicht geklappt. Ist der Speicher voll?'); no(t.error); }; });
const sichere = (...b) => { b.forEach(x => B.set(x.id, x)); return schreib(s => b.forEach(x => s('buch').put(x, x.id))); };
const sichereReihe = r => { R.set(r.id, r); return schreib(s => s('reihe').put(r, r.id)); };
const sichereS = () => schreib(s => s('kv').put(S, 'einstellungen'));
const loesche = b => { B.delete(b.id); bilder.delete(b.id); return schreib(s => { s('buch').delete(b.id); s('bild').delete(b.id); s('bild').delete(b.id + ':r'); s('bild').delete(b.id + ':k'); }); };

/* ---------- Hilfen ---------- */
const FARBEN = ['#b3261e', '#1f4e8c', '#1f6b45', '#5b2a86', '#c4570c', '#0f6f78', '#8c1d52', '#2f3440', '#a37200', '#3d5a1e'];
const streu = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const farbe = b => b.farbe || FARBEN[streu(schluessel(R.get(b.rid)?.name || b.reihe || b.titel)) % FARBEN.length];
const hell = f => { const n = parseInt(f.slice(1), 16); return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000 > 150; };
const stil = f => `--f:${f};--t:${hell(f) ? '#17130a' : '#fff'}`;
const genre = b => (b.rid ? R.get(b.rid)?.genre : b.genre) || '';
const kosten = b => b.bezahlt ?? b.preis ?? null;
const summe = l => l.reduce((s, b) => s + (kosten(b) || 0), 0);
const rund = n => n >= 100 ? zahlDe(Math.round(n)) + ' €' : euro(n);
const anzahl = n => zahlDe(n) + (n === 1 ? ' Buch' : ' Bücher');
const genreWahl = (attr, wert, leer = 'Noch keins') => `<select ${attr}><option value="">${leer}</option>${GENRES.map(g => `<option ${g === wert ? 'selected' : ''}>${h(g)}</option>`).join('')}</select>`;
const mein = () => [...B.values()].filter(b => !b.wunsch);
const vonReihe = rid => mein().filter(b => b.rid === rid).sort((a, b) => a.band - b.band);
const name = b => { const r = R.get(b.rid); return r ? r.name + ' ' + b.band : b.titel || 'Ohne Titel'; };
const fehlend = r => { const da = new Set(vonReihe(r.id).map(b => b.band)), o = []; for (let i = 1; i <= r.bis; i++) if (!da.has(i)) o.push(i); return o; };
const kurz = z => { const o = []; for (let i = 0; i < z.length; i++) { let j = i; while (z[j + 1] === z[j] + 1) j++; o.push(j > i + 1 ? z[i] + '–' + z[j] : z.slice(i, j + 1).join(', ')); i = j; } return o.join(', '); };
function bereiche(t, max = 999) {
  const o = new Set(); for (const m of t.matchAll(/(\d+)\s*(?:[-–]|bis)\s*(\d+)|(\d+)/g)) { let a = +(m[1] || m[3]), b = +(m[2] || m[3]); if (a > b) [a, b] = [b, a]; for (let i = Math.max(1, a); i <= Math.min(b, max); i++) o.add(i); } return [...o].sort((a, b) => a - b);
}
const doppelt = b => { const i = b.isbn && [...B.values()].find(x => x.isbn === b.isbn); if (i) return i; if (!b.band) return null; const r = findeReihe(b.reihe); return r ? [...B.values()].find(x => x.rid === r.id && x.band === b.band) : null; };
const findeReihe = n => n && [...R.values()].find(r => schluessel(r.name) === schluessel(n) || (r.alias || []).includes(schluessel(n)));
const betrag = s => { const m = s.trim().replace(/\s*€$/, '').match(/^\d{1,5}(?:[.,]\d{1,2})?$/); return m ? +m[0].replace(',', '.') : null; };
let tt; function toast(t) { const e = $('#toast'); e.textContent = t; try { e.hidePopover(); } catch {} e.showPopover?.(); clearTimeout(tt); tt = setTimeout(() => { try { e.hidePopover(); } catch {} }, 3200); }
const offline = () => navigator.onLine === false;
const netzfehler = () => offline() ? 'Du bist gerade offline.' : 'Die Nationalbibliothek antwortet gerade nicht. Versuch es gleich noch mal.';

const bildBlob = k => new Promise(ok => { const r = db.transaction('bild').objectStore('bild').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
async function bildUrl(k) { if (bilder.has(k)) return bilder.get(k); let blob = await bildBlob(k); const b = !blob && k.endsWith(':k') && B.get(k.slice(0, -2)); if (b) blob = await motiv(b).catch(() => ''); const u = blob ? URL.createObjectURL(blob) : ''; bilder.set(k, u); return u; }
const bild = b => `<span class="bild" style="${stil(farbe(b))}" ${b.cover === 1 ? `data-bild="${b.id}"` : ''}><em>${h(b.rid ? R.get(b.rid)?.name : b.titel)}${b.band ? `<u>${b.band}</u>` : ''}</em></span>`;
const seher = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; seher.unobserve(e.target); const u = await bildUrl(e.target.dataset.bild); if (u) { const i = new Image(); i.alt = ''; i.src = u; if (e.target.className === 'mot') { const b = B.get(e.target.dataset.bild.slice(0, -2)), r = e.target.closest('.r'); if (b && r) r.style.cssText = r.style.cssText.replace(/--f:.*?;--t:[^;]*/, stil(farbe(b))); } e.target.replaceChildren(i); } }), { rootMargin: '300px' });
const bilderAn = w => w.querySelectorAll('[data-bild]').forEach(e => seher.observe(e));

/* ---------- Cover holen (Open Library erlaubt 100 in 5 Minuten) ---------- */
let laeuft = false; const abrufe = [];
function hauptfarbe(d) {
  const t = Array.from({ length: 12 }, () => [0, 0, 0, 0]), alle = [0, 0, 0, 0];
  for (let i = 0; i < d.length; i += 4) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]], M = Math.max(r, g, b), m = Math.min(r, g, b), s = M - m, hue = s ? (M === r ? ((g - b) / s + 6) % 6 : M === g ? (b - r) / s + 2 : (r - g) / s + 4) * 2 : 0, w = (s / 255) ** 1.5; [r, g, b].forEach((v, k) => { alle[k] += v; t[hue | 0][k] += v * w; }); alle[3]++; t[hue | 0][3] += w; }
  const b = t.reduce((x, y) => y[3] > x[3] ? y : x), n = b[3] > alle[3] * .02 ? b : alle; return '#' + [0, 1, 2].map(k => Math.round(n[k] / n[3] * .94).toString(16).padStart(2, '0')).join('');
}
/* Der Bildausschnitt für den gebauten Buchrücken, einmal klein gespeichert */
async function motiv(b) {
  const roh = await bildBlob(b.id); if (!roh) return ''; const m = await createImageBitmap(roh), c = document.createElement('canvas'), w = m.height * .3, x = c.getContext('2d', { willReadFrequently: true }); c.width = 72; c.height = 156;
  x.drawImage(m, (m.width - w) / 2, m.height * .26, w, w * 156 / 72, 0, 0, 72, 156); const p = document.createElement('canvas'); p.width = p.height = 16; const y = p.getContext('2d', { willReadFrequently: true }); y.drawImage(m, 0, 0, 16, 16); b.farbe = hauptfarbe(y.getImageData(0, 0, 16, 16).data);
  const bl = await new Promise(ok => c.toBlob(ok, 'image/webp', .85)); await schreib(s => { s('bild').put(bl, b.id + ':k'); s('buch').put(b, b.id); }); return bl;
}
async function verkleinert(blob, max = 480) {
  const m = await createImageBitmap(blob), f = Math.min(1, max / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.round(m.width * f); c.height = Math.round(m.height * f);
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(m, 0, 0, c.width, c.height);
  const p = document.createElement('canvas'); p.width = p.height = 16; const y = p.getContext('2d', { willReadFrequently: true }); y.drawImage(c, 0, 0, 16, 16);
  const hex = hauptfarbe(y.getImageData(0, 0, 16, 16).data);
  return { blob: await new Promise(ok => c.toBlob(ok, 'image/webp', .82)), farbe: hex };
}
async function setzeBild(b, roh) { const v = await verkleinert(roh); await schreib(s => s('bild').put(v.blob, b.id)); if (bilder.get(b.id)) URL.revokeObjectURL(bilder.get(b.id)); bilder.delete(b.id); bilder.delete(b.id + ':k'); await schreib(s => s('bild').delete(b.id + ':k')); b.cover = 1; b.farbe = v.farbe; await sichere(b); }
async function coverHolen() {
  if (laeuft || offline()) return; laeuft = true; let neu = 0;
  try {
    for (;;) {
      const b = [...B.values()].find(b => b.isbn && !b.cover); if (!b) break;
      const jetzt = Date.now(); while (abrufe[0] < jetzt - 305e3) abrufe.shift();
      if (abrufe.length >= 90) { setTimeout(coverHolen, abrufe[0] + 306e3 - jetzt); break; }
      abrufe.push(jetzt);
      let r; try { r = await fetch('https://covers.openlibrary.org/b/isbn/' + b.isbn + '-L.jpg?default=false', { signal: AbortSignal.timeout(20000) }); } catch { setTimeout(coverHolen, 60e3); break; }
      if (r.status === 404) { b.cover = 2; b.coverAm = heuteIso(); await sichere(b); continue; }
      if (!r.ok) { setTimeout(coverHolen, 300e3); break; }
      if (!B.has(b.id)) continue;
      try { await setzeBild(b, await r.blob()); } catch { b.cover = 2; await sichere(b); }
      if (++neu % 12 === 0 && !offen()) zeig();
    }
  } finally { laeuft = false; if (neu && !offen()) zeig(); }
}
/* Offline gescannte Bücher nachschlagen */
async function nachschlagen() {
  if (offline()) return; let n = 0;
  for (const b of [...B.values()].filter(b => b.offen)) { try { const d = await perIsbn(b.isbn); if (!d) { delete b.offen; b.titel = 'ISBN ' + b.isbn; await sichere(b); continue; } B.delete(b.id); const dop = doppelt(d); B.set(b.id, b); if (dop) { await loesche(b); toast(name(dop) + ' war schon da.'); continue; } await einstellen(d, b.wunsch, b); n++; } catch { break; } }
  if (n) { toast(n === 1 ? '1 Buch nachgeschlagen' : n + ' Bücher nachgeschlagen'); zeig(); }
}

/* ---------- Deko ---------- */
const oben = `<svg class="katze yuki" aria-hidden="true" viewBox="0 0 160 90"><g style="fill:var(--fell);stroke:var(--kante)"><path d="M20 89C5 88 1 74 9 66c4-4 11 0 8 6-3 5 1 9 9 9l18 8z"/><path d="M18 89C7 71 13 47 43 37c26-9 55-5 70 10 12 12 13 30 10 42z"/></g><path d="M21 89c-6-14-1-31 14-33 13 0 19 14 17 26l18 1c5 0 7 6 2 6z" fill="#fbf6ee"/><path d="M27 72c4-8 12-10 17-6" fill="none" stroke="#d8cdbf" stroke-width="1.6" stroke-linecap="round"/><path d="M96 89c-6-12-3-28 14-30 20-1 27 14 25 30z" fill="#fbf6ee"/><path d="M89 63c9 2 15 12 11 22-9-3-13-13-11-22" style="fill:var(--fell)"/><path d="M104 89c-3-6 3-9 10-9s12 4 10 9zM126 89c-2-6 3-9 9-9s12 4 10 9z" fill="#fbf6ee" stroke="#d8cdbf"/><path d="M99 45l-3-28c0-2 2-3 4-1l12 10c5-1.500 11-1.500 16 0l12-10c2-2 4-1 4 1l-3 28c0 14-10 21-21 21S99 59 99 45z" style="fill:var(--fell);stroke:var(--kante)"/><path d="M101 22l1 12 7-6zM139 22l-1 12-7-6z" fill="#7b5a55"/><path d="M120 27c-2 8-3 14-7 20-8 2-10 9-6 13 5 5 21 5 26 0 4-4 2-11-6-13-4-6-5-12-7-20" fill="#fbf6ee"/><ellipse cx="120" cy="63" rx="5" ry="3" style="fill:var(--fell)"/><path d="M116.200 50.500q3.800-1.800 7.600 0-1 4-3.800 4.800-2.800-.8-3.800-4.800" fill="#e59b98"/><path d="M120 55v2.500q-3 3-6 1M120 57.500q3 3 6 1" fill="none" stroke="#6b5148" stroke-width="1.200" stroke-linecap="round"/><g class="augen"><ellipse cx="109" cy="43.500" rx="4.600" ry="3.900" fill="#f2c230"/><ellipse cx="131" cy="43.500" rx="4.600" ry="3.900" fill="#f2c230"/><ellipse cx="109.300" cy="43.500" rx="1.700" ry="3.300" fill="#15110f"/><ellipse cx="130.700" cy="43.500" rx="1.700" ry="3.300" fill="#15110f"/><path d="M107.500 42h.01M129.500 42h.01" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/></g><path d="M106 55l-14-3M106 58l-13 2M134 55l14-3M134 58l13 2" stroke="#fff" stroke-width=".8" opacity=".8" stroke-linecap="round"/></svg>`;
const unten = `<svg class="katze kyuubi" aria-hidden="true" viewBox="0 0 176 90"><path d="M42.1 88.4Q40.9 81.9 42 71.9L44.7 74.9Q44.5 68 47.8 58.5L50.4 62.4Q51.2 55 56.4 46.3L59.1 51.6Q62.2 45.4 69.7 38.5L70.1 43.1Q74.9 38.4 83.9 33.6L82.9 37.5Q88.4 32.5 98.2 29.3L96.6 35.1Q103.1 33.1 113.3 32.9L110.6 36Q117.5 34.9 127.5 37L123.9 40.1Q131.4 39.8 140.8 43.9L135.9 47.2Q142.4 49.5 150.3 55.9L145.7 57Q151 61 157 69.2L152.9 68.7Q158.7 73.4 163 82.6L157.1 81.9Q159.8 87.9 161.2 97.9L157.9 95.6V89H42z" style="fill:var(--fell);stroke:var(--kante)"/><path d="M96 46q9 5 10 15M112 45q9 6 9 16M127 51q8 6 7 15M88 53q7 5 8 13" fill="none" style="stroke:var(--strich)" stroke-width="1.800" stroke-linecap="round"/><path d="M108 57q5 5 3 13l-3-5q0 5-4 8 2-9 4-16" fill="#cfc6bd"/><path d="M166 66Q169.6 69.8 172.6 76.9L169 76Q168.8 81.7 165.2 88.8L163 85Q158.3 90.7 149.2 94.9L150 89H76C70 86 74 80 84 78Q89.8 74.3 99.8 71.3L98 75Q103.9 71.1 114 68.7L112 73Q117.2 67.3 127 63.1L126 69Q129.9 63.3 138.1 57.3L138 62C146 53 162 54 166 66z" style="fill:var(--fell);stroke:var(--kante)"/><path d="M92 84q18-1 32-6M112 85q20-1 34-9M138 82q12-3 19-11" fill="none" style="stroke:var(--strich)" stroke-width="1.800" stroke-linecap="round"/><path d="M18 58Q14.2 60.9 11.8 66.5L16 66Q13.8 70.9 14.9 77.2L19 74Q17.1 80.1 19.4 86.2L24 81L76 84Q76.4 78.9 80 73.1L82 77Q79.2 72.1 79.5 65.3L84 68Q77.2 65.8 72.1 59.2L79 58z" fill="#fbf6ee"/><path d="M27 71q2 6 7 9M68 71q-1 6-6 9M47 74v7" fill="none" stroke="#d8cdbf" stroke-width="1.500" stroke-linecap="round"/><path d="M21 89c-3-7 5-10 13-10s14 4 12 10zM49 89c-3-7 5-10 13-10s14 4 12 10z" fill="#fbf6ee" stroke="#d8cdbf"/><g transform="rotate(-6 47 52)"><path d="M23 16l-1.500-6 4 3.500M71 16l1.500-6-4 3.500" style="fill:var(--fell);stroke:var(--fell)" stroke-linejoin="round"/><path d="M20 53C20 46 22 40 25 36L23 15c0-3 2-4 4-2l13 12q7-1.800 14 0L67 13c2-2 4-1 4 2l-2 21c3 4 5 10 5 17l3 5-5 0 1 5-6-1C62 69 55 72 47 72S32 69 27 62l-6 1 1-5-5 0z" style="fill:var(--fell);stroke:var(--kante)"/><path d="M27 19l1 14 9-6.500zM67 19l-1 14-9-6.500z" fill="#7b5a55"/><path d="M28 32l2.500-9 1.500 7zM66 32l-2.500-9-1.500 7z" fill="#e9ddd0" opacity=".75"/><path d="M53 28c-6 5-9 12-11 19-9 1-15 9-10 15 6 7 24 7 30 0 4-6 0-13-7-14-2-6-1-13-2-20" fill="#fbf6ee"/><path d="M43.200 52q3.800-1.800 7.600 0-1 4-3.800 4.800-2.800-.8-3.800-4.800" fill="#e59b98"/><path d="M47 56.500V59q-3 3-6 1M47 59q3 3 6 1" fill="none" stroke="#6b5148" stroke-width="1.200" stroke-linecap="round"/><g class="zu2"><path d="M28.500 45q5 4.500 9.500 .5M57 45.500q4.500 4 9.500-.5" fill="none" stroke="#b9a99c" stroke-width="2" stroke-linecap="round"/></g><g class="wach"><ellipse cx="33" cy="45" rx="5.200" ry="4.200" style="fill:var(--fell)"/><ellipse cx="61.800" cy="45" rx="5.200" ry="4.200" style="fill:var(--fell)"/><ellipse cx="33.200" cy="45" rx="4.600" ry="3.900" fill="#f2c230"/><ellipse cx="61.600" cy="45" rx="4.600" ry="3.900" fill="#f2c230"/><ellipse cx="33.600" cy="45" rx="1.700" ry="3.300" fill="#15110f"/><ellipse cx="61.200" cy="45" rx="1.700" ry="3.300" fill="#15110f"/><path d="M31.800 43.500h.01M60 43.500h.01" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/></g><path d="M34 57l-17-2M34 60l-16 4M60 57l17-3M60 60l16 3" stroke="#fff" stroke-width=".8" opacity=".85" stroke-linecap="round"/></g></svg>`;
const pflanze = `<svg class="pflanze" aria-hidden="true" viewBox="0 0 74 120" style="stroke:none"><path d="M37 88C36 60 30 40 14 26c-4 22 4 44 23 62" fill="#3f6b4a"/><path d="M37 88c1-34 9-56 25-70 6 26-4 52-25 70" fill="#4f8159"/><path d="M37 88C32 62 34 34 38 6c10 30 8 56-1 82" fill="#2f5539"/><path d="M37 88C24 78 12 74 2 76c8 14 22 18 35 12M37 88c13-12 25-14 35-10-10 14-22 16-35 10" fill="#467552"/><path d="M18 88h38l-5 32H23z" fill="#b9694a"/><path d="M18 88h38l-1 8H19z" fill="#9c5439"/></svg>`;

/* ---------- Yuki und Kyuubi reagieren ---------- */
function pruefeKomplett(rid) {
  const r = R.get(rid); if (!r || r.unbekannt || r.bis < 2 || (r.gefeiert || 0) >= r.bis || fehlend(r).length) return;
  r.gefeiert = r.bis; sichereReihe(r); setTimeout(() => feiern(r), 450);
}
let festZustand = false;
function feiern(r) {
  const d = $('#fest'); if (d.open) return; const f = ['#b3261e', '#f2c230', '#1f6b45', '#1f4e8c', '#c4570c', '#8c1d52'];
  d.innerHTML = `<div class="konfetti" aria-hidden="true">${Array.from({ length: 46 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${f[i % 6]};animation-delay:${(i * 0.13 % 2.4).toFixed(2)}s;animation-duration:${(2.6 + i % 5 * .35).toFixed(2)}s;--d:${(i % 2 ? 1 : -1) * (12 + i % 7 * 6)}px"></i>`).join('')}</div>
  <div class="festtext"><h2>${h(r.name)} ist komplett!</h2><p>Alle ${zahlDe(r.bis)} Bände stehen im Regal.</p></div>
  <div class="party" aria-hidden="true"><div class="gast a"><u></u>${oben}</div><div class="gast b"><u></u>${unten}</div></div><div class="deck"></div>
  <div class="festfuss"><button class="knopf haupt voll" data-a="festzu">Weiter</button></div>`;
  d.showModal(); festZustand = !history.state?.b; if (festZustand) history.pushState({ b: 1 }, ''); navigator.vibrate?.([60, 60, 60, 60, 160]);
}
/* Yuki legt sich auf ein angefangenes Buch, wenn es eine Woche liegen bleibt */
const tageSeit = s => s ? Math.round((new Date(heuteIso() + 'T12:00') - new Date(s + 'T12:00')) / 864e5) : 0;
const liegtRum = () => mein().filter(b => b.status === 'lese').map(b => [b, tageSeit(b.leseAm || b.am)]).filter(x => x[1] >= 7).sort((x, y) => x[1] - y[1])[0];
function yukiOben() {
  const l = genreF || wort ? null : liegtRum(); if (!l) return ['', oben]; const [b, t] = l;
  return [`<button class="mahnung" data-a="buch" data-id="${b.id}">Yuki liegt auf ${b.rid ? h(name(b)) : '„' + h(b.titel) + '“'}. Du hast seit ${t} Tagen nicht weitergelesen.</button>`, `<button class="draufyuki" data-a="buch" data-id="${b.id}" aria-label="${h(name(b))} öffnen">${oben}<span style="${stil(farbe(b))}">${h(name(b))}</span></button>`];
}

/* ---------- Ansichten ---------- */
let tab = 'regal', filter = 'alle', genreF = '', wort = '';
const FILTER = { alle: 'Alles', manga: 'Mangas', buch: 'Bücher', neu: 'Ungelesen', lese: 'Lese ich', leih: 'Verliehen' };
const passt = b => (filter === 'alle' || (filter === 'leih' ? !!b.leih : filter === 'manga' || filter === 'buch' ? b.art === filter : b.status === filter)) && (!genreF || (genre(b) || 'Ohne Genre') === genreF) && (!wort || schluessel(name(b) + b.titel + b.autor + b.isbn + (b.ort || '') + genre(b)).includes(schluessel(wort)));
const ruecken = (b, gross) => {
  if (b.ruecken) return `<button class="r echt ${b.status === 'neu' ? 'neu' : ''} ${b.leih ? 'weg' : ''}" data-a="buch" data-id="${b.id}" style="${stil(farbe(b))};width:${Math.max(14, Math.min(70, Math.round(178 * b.ruecken)))}px;height:178px" aria-label="${h(name(b))}"><span data-bild="${b.id}:r"></span></button>`;
  const w = b.rid ? 25 : Math.max(27, Math.min(46, 21 + (b.seiten || 220) / 18)), ho = b.rid ? 178 : 160 + streu(b.id) % 20, au = !b.rid && w > 29 ? (b.autor || '').split(' ').pop() : '';
  return `<button class="r ${b.status === 'neu' ? 'neu' : ''} ${b.leih ? 'weg' : ''} ${b.cover === 1 ? 'mitbild' : ''}" data-a="buch" data-id="${b.id}" style="${stil(farbe(b))};width:${w}px;height:${ho}px" aria-label="${h(name(b))}"><i>${h(b.rid ? R.get(b.rid).name : b.titel)}${au ? `<small>${h(au)}</small>` : ''}</i>${b.band ? `<b>${b.band}</b>` : ''}${b.cover === 1 ? `<span class="mot" data-bild="${b.id}:k"></span>` : ''}</button>`;
};
function navi() {
  const k = (t, n, i) => `<button data-a="tab" data-t="${t}" ${tab === t ? 'aria-current="page"' : ''}>${svg(i)}${n}</button>`;
  $('#nav').innerHTML = k('regal', 'Regal', 'regal') + k('fehlt', 'Fehlt mir', 'luecke') + `<button class="scan" data-a="scan" aria-label="Strichcode scannen">${svg('scan')}</button><button data-a="neu">${svg('plus')}Eintragen</button>` + k('mehr', 'Überblick', 'mehr');
}
function zeig() {
  navi(); const m = $('#main'), y = scrollY, seit = [...m.querySelectorAll('.reihe')].map(e => [e.dataset.k, e.scrollLeft]);
  if (tab === 'regal') m.innerHTML = sRegal(); else if (tab === 'fehlt') m.innerHTML = sFehlt(); else m.innerHTML = sMehr();
  bilderAn(m); if (tab === 'regal') faecher();
  seit.forEach(([k, l]) => { const e = m.querySelector(`.reihe[data-k="${k}"]`); if (e) e.scrollLeft = l; }); scrollTo(0, y);
}
function sRegal() {
  const a = mein(); if (!a.length) return `<div class="wand"><div class="titel"><div><h1>Unser Regal</h1><p>Noch ist es leer</p></div>${oben}${pflanze}</div></div><div class="deck"></div><div class="fach"><div class="reihe">${unten}</div><div class="brett"></div></div>
  <div class="karte"><h3>So füllst du es am schnellsten</h3><p>Mangareihen trägst du auf einen Schlag ein, zum Beispiel „One Piece, Band 1 bis 106“. Oder du fotografierst ein Regalbrett, und die App liest die Buchrücken. Einzelne Bücher scannst du am Strichcode.</p>
  <button class="knopf haupt voll" style="margin-top:14px" data-a="regalfoto">${svg('kamera')}Regal fotografieren</button><div class="knoepfe" style="margin-top:10px"><button class="knopf" data-a="reiheneu">${svg('stapel')}Ganze Reihe</button><button class="knopf" data-a="scan">${svg('scan')}Scannen</button></div>
  <button class="knopf voll" style="margin-top:10px" data-a="sicherungrein">Sicherung einlesen</button></div>`;
  const gs = [...new Set(a.map(b => genre(b) || 'Ohne Genre'))].sort((x, y) => x.localeCompare(y, 'de')), z = genreF ? a.filter(b => (genre(b) || 'Ohne Genre') === genreF) : a, k = summe(z), [mahn, yuki] = yukiOben();
  return `<div class="wand"><div class="suchzeile">${svg('lupe')}<input class="suche" id="wort" type="search" placeholder="Titel, Autor oder Reihe" aria-label="Regal durchsuchen" value="${h(wort)}" autocomplete="off"></div>
  <div class="chips">${Object.entries(FILTER).map(([k, n]) => `<button class="chip" data-a="filter" data-f="${k}" aria-pressed="${filter === k && !(genreF && k === 'alle')}">${n}</button>`).join('')}<select class="chip" id="genref" aria-label="Genre" ${genreF ? 'data-an' : ''}><option value="">Genre</option>${gs.map(g => `<option ${g === genreF ? 'selected' : ''}>${h(g)}</option>`).join('')}</select><button class="chip" data-a="ansicht">${S.ansicht === 'ruecken' ? 'Cover zeigen' : 'Buchrücken zeigen'}</button></div>${mahn}
  <div class="titel"><div><h1>${h(genreF || 'Unser Regal')}</h1><p>${anzahl(z.length)}${k ? '<br>für etwa ' + rund(k) : ''}</p></div>${yuki}${pflanze}</div></div><div class="deck"></div><div id="faecher"></div>`;
}
function faecher() {
  const ziel = $('#faecher'); if (!ziel) return; const a = mein().filter(passt); let o = '';
  if (!a.length) o = `<div class="leerseite"><h2>Nichts gefunden</h2><p>${wort ? 'Zu „' + h(wort) + '“ steht nichts im Regal.' : 'Hier steht gerade kein Buch.'}</p></div>`;
  else if (S.ansicht === 'cover') o = `<div class="cover">${a.sort((x, y) => name(x).localeCompare(name(y), 'de', { numeric: true })).map(b => `<button data-a="buch" data-id="${b.id}">${bild(b)}<small>${h(name(b))}</small></button>`).join('')}</div>`;
  else {
    const reihen = [...new Set(a.filter(b => b.rid).map(b => b.rid))].map(i => R.get(i)).sort((x, y) => x.name.localeCompare(y.name, 'de'));
    for (const r of reihen) {
      const da = new Map(a.filter(b => b.rid === r.id).map(b => [b.band, b])), ganz = filter === 'alle' && !wort && !genreF || schluessel(r.name).includes(schluessel(wort)) && filter === 'alle' && !genreF, hab = vonReihe(r.id).length;
      const gr = true; let s = ''; const bis = Math.max(r.bis, ...da.keys());
      for (let i = 1; i <= bis; i++) s += da.has(i) ? ruecken(da.get(i), gr) : ganz ? `<button class="r leer" data-a="luecke" data-r="${r.id}" data-n="${i}" style="width:25px;height:${gr ? 178 : 128}px" aria-label="${h(r.name)} ${i} fehlt"><b>${i}</b></button>` : '';
      o += `<section class="fach"><div class="reihe ${gr ? 'gross' : ''}" data-k="${r.id}">${s}</div><button class="brett" data-a="reihe" data-r="${r.id}"><b>${h(r.name)}</b><span>${hab >= bis ? 'komplett' : hab + ' von ' + bis}</span></button></section>`;
    }
    const e = a.filter(b => !b.rid).sort((x, y) => (x.autor || '').split(' ').pop().localeCompare((y.autor || '').split(' ').pop(), 'de'));
    for (const [k, n] of [['buch', 'Bücher'], ['manga', 'Einzelne Mangas']]) { const t = e.filter(b => b.art === k); const gr = true; if (t.length) o += `<section class="fach"><div class="reihe ${gr ? 'gross' : ''}" data-k="${k}">${t.map(b => ruecken(b, gr)).join('')}</div><div class="brett"><b>${n}</b><span>${t.length}</span></div></section>`; }
  }
  ziel.innerHTML = o; bilderAn(ziel);
  [...ziel.querySelectorAll('.reihe')].pop()?.insertAdjacentHTML('beforeend', unten);
}
function sFehlt() {
  const w = [...B.values()].filter(b => b.wunsch), l = [...R.values()].map(r => [r, fehlend(r)]).filter(x => x[1].length && vonReihe(x[0].id).length).sort((a, b) => a[1].length - b[1].length), n = l.reduce((s, x) => s + x[1].length, 0);
  return `<div class="kopf"><h1>${n + w.length ? 'Das fehlt dir noch' : 'Dir fehlt nichts'}</h1><p>${n ? (n === 1 ? '1 Band' : zahlDe(n) + ' Bände') + ' in deinen Reihen' : 'Lücken in Reihen und Wünsche stehen hier.'}</p></div>
  ${n + w.length ? `<div style="padding:14px 18px 0"><button class="knopf haupt voll" data-a="teilen">${svg('teil')}Liste teilen</button></div>` : ''}
  ${w.length ? `<div class="karte"><h3>Wunschliste</h3><div>${w.map(b => `<div class="zeile">${bild(b)}<div><b>${h(name(b))}</b><span class="klein leise">${h([b.autor, b.preis && euro(b.preis)].filter(Boolean).join(', '))}</span></div><button class="knopf" data-a="gekauft" data-id="${b.id}">Gekauft</button><button class="zu" data-a="wunschweg" data-id="${b.id}" aria-label="Von der Wunschliste nehmen">${svg('zu')}</button></div>`).join('')}</div></div>` : ''}
  ${l.map(([r, f]) => { const p = f.reduce((s, i) => s + (r.baende[i]?.preis || 0), 0); return `<button class="karte" style="display:block;width:calc(100% - 36px);text-align:left" data-a="reihe" data-r="${r.id}"><h3>${h(r.name)}</h3><p>Band ${kurz(f)}</p><p class="leise klein" style="margin-top:6px">${f.length === 1 ? '1 Band fehlt' : f.length + ' Bände fehlen'}${p ? ', im Laden etwa ' + euro(p) : ''}</p></button>`; }).join('')}`;
}
function nachGenre(a) {
  const m = new Map(); for (const b of a) { const g = genre(b) || 'Ohne Genre'; m.has(g) ? m.get(g).push(b) : m.set(g, [b]); }
  const l = [...m].map(([g, l]) => ({ g, l, gel: l.filter(b => b.status === 'gelesen').length })).sort((x, y) => (x.g === 'Ohne Genre') - (y.g === 'Ohne Genre') || y.l.length - x.l.length), max = Math.max(...l.map(x => x.l.length)); return l.map(x => ({ ...x, max }));
}
function sMehr() {
  const a = mein(), g = a.filter(b => b.status === 'gelesen'), mit = a.filter(b => kosten(b) !== null).length, jahr = String(new Date().getFullYear()), leih = a.filter(b => b.leih), seiten = g.reduce((s, b) => s + (b.seiten || 0), 0);
  const p = a.length ? Math.round(g.length / a.length * 100) : 0;
  const z = (n, t) => `<div><b>${n}</b><span class="klein leise">${t}</span></div>`;
  return `<div class="kopf"><h1>Überblick</h1></div>
  <div class="karte"><div class="zahlen">${z(zahlDe(a.filter(b => b.art === 'manga').length), 'Mangas')}${z(zahlDe(a.filter(b => b.art === 'buch').length), 'Bücher')}${z(zahlDe(g.filter(b => (b.gelesenAm || '').startsWith(jahr)).length), jahr + ' gelesen')}${z(zahlDe(seiten), 'Seiten gelesen')}</div>
  <p style="margin-top:18px"><b>${p} %</b> deiner Sammlung hast du gelesen</p><div class="balken"><i style="width:${p}%"></i></div>
</div>
  ${mit ? `<div class="karte"><h3>Was die Sammlung gekostet hat</h3><p class="gross">${rund(summe(a))}</p><p class="klein leise">${mit < a.length ? 'Preis bekannt bei ' + mit + ' von ' + a.length + ' Büchern. ' : ''}Es zählt der Ladenpreis, außer du trägst beim Buch oder bei der Reihe ein, was du bezahlt hast.</p></div>` : ''}
  ${a.length ? `<div class="karte"><h3>Nach Genre</h3><div>${nachGenre(a).map(x => `<button class="genre" data-a="genre" data-g="${h(x.g)}"><span><b>${h(x.g)}</b><span>${anzahl(x.l.length)}${summe(x.l) ? ', ' + rund(summe(x.l)) : ''}</span></span><span class="balken"><i style="width:${x.l.length / x.max * 100}%"></i></span><small class="leise">${x.gel ? x.gel + ' gelesen' : 'noch nichts gelesen'}</small></button>`).join('')}</div></div>` : ''}
  ${leih.length ? `<div class="karte"><h3>Verliehen</h3><div>${leih.map(b => `<div class="zeile"><div><b>${h(name(b))}</b><span class="klein leise">an ${h(b.leih.wer)} seit ${datum(b.leih.seit)}</span></div><button class="knopf" data-a="zurueck" data-id="${b.id}">Ist zurück</button></div>`).join('')}</div></div>` : ''}
  <div class="karte"><h3>Sicherung</h3><p>Deine Sammlung liegt nur auf diesem Gerät. ${S.gesichert ? 'Zuletzt gesichert am ' + datum(S.gesichert) + '.' : '<b>Du hast noch keine Sicherung.</b>'}</p>
  <div class="knoepfe"><button class="knopf haupt" data-a="sichern" ${B.size ? '' : 'disabled'}>Sicherung speichern</button><button class="knopf" data-a="sicherungrein">Sicherung einlesen</button></div></div>
  <div class="karte"><h3>Wem gehört was?</h3><p class="leise klein">Die beiden Namen kannst du bei jedem Buch auswählen.</p><div class="zwei"><label>Name 1<input id="p0" value="${h(S.personen[0])}" maxlength="14"></label><label>Name 2<input id="p1" value="${h(S.personen[1])}" maxlength="14"></label></div></div>
  <div class="karte"><h3>Regal fotografieren</h3><p>${lager.hol('br_key') || S.kiKarten ? 'Die Bilderkennung von Google ist eingerichtet.' : 'Dafür brauchst du einmalig einen kostenlosen Schlüssel von Google.'}</p><button class="knopf voll" style="margin-top:12px" data-a="kki">${lager.hol('br_key') || S.kiKarten ? 'Schlüssel ändern' : 'Einrichten'}</button></div>
  <p class="klein" style="padding:18px;color:var(--wandtext)">Buchdaten: Deutsche Nationalbibliothek und Open Library. Cover: Open Library.</p>`;
}

/* ---------- Blätter ---------- */
const offen = () => $('#blatt').open || $('#scan').open || $('#fest').open;
function blatt(titel, html) {
  const d = $('#blatt'); $('#binhalt').innerHTML = `<div class="bkopf"><h2>${h(titel)}</h2><button class="zu" data-a="zu" aria-label="Schließen">${svg('zu')}</button></div>` + html;
  if (!d.open) { d.showModal(); history.pushState({ b: 1 }, ''); } d.scrollTop = 0; bilderAn(d);
}
const zu = () => { if (history.state?.b) history.back(); else schliess(); };
function schliess() { stopp(); if (fundbild) { fundbild.ab?.abort(); fundbild = null; } $('#fest').open && $('#fest').close(); $('#scan').open && $('#scan').close(); $('#blatt').open && $('#blatt').close(); zeig(); coverHolen(); }
addEventListener('popstate', schliess);
document.querySelectorAll('dialog').forEach(d => { d.addEventListener('cancel', e => { e.preventDefault(); d.id === 'fest' ? A.festzu() : zu(); }); d.addEventListener('click', e => { if (e.target === d && d.id === 'blatt') zu(); }); });

function bBuch(b) {
  const r = R.get(b.rid), wahl = (f, o) => `<div class="wahl">${Object.entries(o).map(([k, n]) => `<button data-a="setz" data-id="${b.id}" data-f="${f}" data-v="${k}" aria-pressed="${String(b[f] ?? '') === k}">${h(n)}</button>`).join('')}</div>`;
  blatt(name(b), `<div class="buch"><div>${bild(b)}<button class="knopf voll klein" style="margin-top:8px;padding:8px" data-a="foto" data-id="${b.id}">Eigenes Cover</button><button class="knopf voll klein" style="margin-top:8px;padding:8px" data-a="rueckeneins" data-id="${b.id}">Echter Rücken</button>${b.ruecken ? `<button class="knopf voll klein" style="margin-top:8px;padding:8px" data-a="rueckenweg" data-id="${b.id}">Foto entfernen</button>` : ''}</div><dl class="fakten">
  ${[['Titel', b.rid && b.titel], ['Untertitel', b.unter], ['Autor', b.autor], ['Verlag', [b.verlag, b.jahr].filter(Boolean).join(', ')], ['Seiten', b.seiten], ['Genre', genre(b)], ['Ladenpreis', b.preis && euro(b.preis)], ['Steht', b.ort], ['ISBN', b.isbn]].filter(x => x[1]).map(x => `<dt>${x[0]}</dt><dd>${h(x[1])}</dd>`).join('')}</dl></div>
  <label>Gelesen?</label>${wahl('status', { neu: 'Noch nicht', lese: 'Lese ich', gelesen: 'Gelesen' })}
  ${b.status === 'lese' ? `<label>Ich bin auf Seite${b.seiten ? ' (von ' + b.seiten + ')' : ''}<input inputmode="numeric" data-e="seite" data-id="${b.id}" value="${h(b.seite)}"></label><button class="knopf voll" style="margin-top:10px" data-a="heutegelesen" data-id="${b.id}">Heute weitergelesen</button><p class="klein leise" style="margin-top:6px">Zuletzt gelesen ${tageSeit(b.leseAm || b.am) ? 'am ' + datum(b.leseAm || b.am) : 'heute'}</p>` : ''}
  ${b.status === 'gelesen' ? `<div class="sterne" style="margin-top:8px" aria-label="Bewertung">${[1, 2, 3, 4, 5].map(i => `<button class="${(b.sterne || 0) >= i ? 'an' : ''}" data-a="stern" data-id="${b.id}" data-v="${i}" aria-label="${i} von 5 Sternen">★</button>`).join('')}</div>` : ''}
  <label>Gehört</label>${wahl('besitz', { 0: S.personen[0], 1: S.personen[1], 2: 'Uns beiden' })}
  <div class="zwei"><label>Bezahlt in €<input inputmode="decimal" data-e="bezahlt" data-id="${b.id}" value="${b.bezahlt == null ? '' : String(b.bezahlt).replace('.', ',')}" placeholder="${b.preis ? h(euro(b.preis)) : ''}"></label><label>Genre${genreWahl(`data-e="genre" data-id="${b.id}"`, genre(b))}</label></div>${b.rid ? '<p class="klein leise" style="margin-top:6px">Das Genre gilt für die ganze Reihe.</p>' : ''}
  <label>Notiz<textarea data-e="notiz" data-id="${b.id}">${h(b.notiz)}</textarea></label>
  ${b.leih ? `<p class="hinweis" style="margin:16px 0 0">Verliehen an ${h(b.leih.wer)} seit ${datum(b.leih.seit)}</p>` : `<label>Verleihen an<input id="leihwer" placeholder="Name" autocomplete="off"></label>`}
  <div class="knoepfe">${b.leih ? `<button class="knopf haupt" data-a="zurueck" data-id="${b.id}">Ist zurück</button>` : `<button class="knopf" data-a="leihen" data-id="${b.id}">Verleihen</button>`}<button class="knopf" data-a="aendern" data-id="${b.id}">${svg('stift')}Ändern</button>${r ? `<button class="knopf" data-a="reihe" data-r="${r.id}">Zur Reihe</button>` : ''}<button class="knopf rot" data-a="weg" data-id="${b.id}">Aus dem Regal nehmen</button></div>`);
}
function bReihe(r) {
  const da = new Map(vonReihe(r.id).map(b => [b.band, b])), f = fehlend(r), g = [...da.values()].filter(b => b.status === 'gelesen').length, bis = Math.max(r.bis, 0, ...da.keys()), fa = farbe([...da.values()][0] || { rid: r.id });
  blatt(r.name, `<p class="leise">${h(r.autor || '')}</p><p style="margin-top:8px"><b>${da.size} von ${bis}</b> Bänden im Regal, ${g} gelesen</p><div class="balken"><i style="width:${bis ? da.size / bis * 100 : 0}%"></i></div>
  <div class="nummern" style="${stil(fa)}">${Array.from({ length: bis }, (_, i) => i + 1).map(i => { const b = da.get(i); return b ? `<button class="da ${b.status === 'neu' ? 'un' : ''}" data-a="buch" data-id="${b.id}">${i}</button>` : `<button data-a="luecke" data-r="${r.id}" data-n="${i}" aria-label="Band ${i} fehlt">${i}</button>`; }).join('')}</div>
  <p class="klein leise" style="margin-top:10px">Gestrichelt fehlt. Ein Balken oben heißt noch ungelesen.</p>
  ${f.length ? `<p style="margin-top:14px"><b>Es fehlt:</b> Band ${kurz(f)}</p>` : ''}
  <label>Diese Bände habe ich auch<input id="mehrb" inputmode="text" placeholder="z. B. 1-40, 43" autocomplete="off"></label><button class="knopf haupt voll" style="margin-top:10px" data-a="baendedazu" data-r="${r.id}">Ins Regal stellen</button>
  <label>Gelesen bis Band<input id="gelb" inputmode="numeric" autocomplete="off" placeholder="z. B. 30"></label><button class="knopf voll" style="margin-top:10px" data-a="gelesenbis" data-r="${r.id}">Als gelesen eintragen</button>
  <div class="zwei"><label>Genre${genreWahl(`id="rgenre" data-r="${r.id}"`, r.genre)}</label><label>Bezahlt pro Band<input id="rpreis" data-r="${r.id}" inputmode="decimal" autocomplete="off" placeholder="z. B. 5"></label></div><p class="klein leise" style="margin-top:6px">Deine ${da.size} Bände haben zusammen etwa ${euro(summe([...da.values()]))} gekostet.</p>
  <div class="knoepfe"><button class="knopf" data-a="reihefrisch" data-r="${r.id}">Nach neuen Bänden schauen</button>${da.size ? `<button class="knopf" data-a="ruecken" data-r="${r.id}">Echte Buchrücken fotografieren</button>` : ''}<button class="knopf" data-a="reiheum" data-r="${r.id}">Reihe ändern</button></div>`);
}
const dBand = (r, n) => ({ ...(r.baende[n] || {}), autor: r.autor, art: r.art, reihe: r.name, band: n, verlag: r.verlag || '' });
function bLuecke(r, n) {
  const d = dBand(r, n), w = [...B.values()].find(b => b.wunsch && b.rid === r.id && b.band === n);
  blatt(r.name + ' ' + n, `<p>${d.titel ? '„' + h(d.titel) + '“ ' : ''}steht noch nicht in deinem Regal.${d.preis ? ' Im Laden kostet der Band ' + euro(d.preis) + '.' : ''}</p>${d.isbn ? `<p class="leise klein" style="margin-top:6px">ISBN ${d.isbn}</p>` : ''}
  <div class="knoepfe"><button class="knopf haupt" data-a="bandda" data-r="${r.id}" data-n="${n}">Habe ich</button>${w ? '<p class="hinweis" style="margin:0">Steht auf der Wunschliste</p>' : `<button class="knopf" data-a="bandwunsch" data-r="${r.id}" data-n="${n}">Auf die Wunschliste</button>`}<button class="knopf" data-a="reihe" data-r="${r.id}">Zur Reihe</button></div>`);
}
function bNeu() {
  blatt('Eintragen', `<label style="margin-top:0">Titel, Autor oder ISBN<input id="such" type="search" autocomplete="off" enterkeyhint="search"></label><button class="knopf haupt voll" style="margin-top:10px" data-a="suchen">${svg('lupe')}Buch suchen</button><div id="treffer" style="margin-top:12px"></div>
  <button class="knopf voll" style="margin-top:16px" data-a="regalfoto">${svg('kamera')}Regal fotografieren</button>
  <div class="knoepfe" style="margin-top:10px"><button class="knopf" data-a="reiheneu">${svg('stapel')}Ganze Reihe</button><button class="knopf" data-a="selbst">${svg('stift')}Selbst eintragen</button></div>`);
}
let treffer = [];
const zTreffer = (b, i) => { const d = doppelt(b); return `<div class="zeile">${bild({ ...b, id: 'x', rid: '', titel: b.titel || b.reihe })}<div><b>${h(b.reihe && b.band ? b.reihe + ' ' + b.band : b.titel)}</b><span class="klein leise">${h([b.autor, b.verlag, b.jahr].filter(Boolean).join(', '))}</span></div>${d && !d.wunsch ? '<span class="klein"><b>Hast du</b></span>' : `<button class="knopf" data-a="nimm" data-i="${i}">Dazu</button>`}</div>`; };
async function suchen() {
  const q = $('#such').value.trim(), z = $('#treffer'); if (!q) return $('#such').focus(); z.innerHTML = '<p class="leise">Suche läuft …</p>';
  try { const i = isbn13(q); treffer = i ? [await perIsbn(i)].filter(Boolean) : await suche(q); if (!$('#treffer')) return; $('#treffer').innerHTML = treffer.length ? treffer.slice(0, 40).map(zTreffer).join('') : '<p>Nichts gefunden. Probier weniger Wörter oder trag das Buch selbst ein.</p>'; }
  catch { if ($('#treffer')) $('#treffer').innerHTML = `<p>${netzfehler()}</p>`; }
}
function bReiheNeu() {
  blatt('Ganze Reihe eintragen', `<label style="margin-top:0">Name der Reihe<input id="rname" autocomplete="off" enterkeyhint="search" placeholder="z. B. Detektiv Conan"></label><button class="knopf haupt voll" style="margin-top:10px" data-a="rsuchen">${svg('lupe')}Reihe suchen</button><div id="treffer" style="margin-top:12px"></div>`); $('#rname').focus();
}
let reihentreffer = [];
async function rsuchen() {
  const q = $('#rname').value.trim(); if (!q) return $('#rname').focus(); const sag = t => { const z = $('#treffer'); if (z) z.innerHTML = `<p class="leise">${t}</p>`; };
  sag('Suche läuft …');
  const selbst = `<button class="knopf voll" style="margin-top:12px" data-a="rselbst">„${h(q)}“ ohne Daten anlegen</button>`;
  try { reihentreffer = await sucheReihen(q, (a, n) => sag(`Suche läuft … ${a} von ${n} Einträgen`)); const z = $('#treffer'); if (!z) return;
    z.innerHTML = (reihentreffer.length ? reihentreffer.map((r, i) => `<button class="zeile" data-a="rnimm" data-i="${i}"><div><b>${h(r.name)}</b><span class="klein leise">${h([r.autor, r.bis === 1 ? '1 Band' : 'bis Band ' + r.bis].filter(Boolean).join(', '))}</span></div></button>`).join('') : '<p>Keine Reihe mit diesem Namen gefunden.</p>') + selbst;
  } catch { const z = $('#treffer'); if (z) z.innerHTML = `<p>${netzfehler()}</p>` + selbst; }
}
let neueReihe;
function bReiheBaende(t) {
  neueReihe = t; const alt = findeReihe(t.name); if (alt) { Object.assign(alt.baende, { ...t.baende, ...{} }); alt.bis = Math.max(alt.bis, t.bis); sichereReihe(alt); toast('Die Reihe steht schon im Regal.'); return bReihe(alt); }
  blatt(t.name, `<p>${t.bis ? 'Bisher sind ' + t.bis + ' Bände auf Deutsch erschienen.' : 'Wie viele Bände es gibt, trägst du selbst ein.'} Welche hast du?</p>
  ${t.bis ? '' : '<label>Bände insgesamt<input id="rbis" inputmode="numeric" autocomplete="off"></label>'}<label>Meine Bände<input id="rb" inputmode="text" autocomplete="off" placeholder="z. B. 1-106, 108"></label>
  <label>Gehört</label><div class="wahl" id="rbes">${[S.personen[0], S.personen[1], 'Uns beiden'].map((n, i) => `<button data-a="rbes" data-v="${i}" aria-pressed="${i === 0}">${h(n)}</button>`).join('')}</div>
  <label class="schalter" style="margin-top:14px"><input type="checkbox" id="rgel">Alle schon gelesen</label>
  <div class="knoepfe">${t.bis ? `<button class="knopf" data-a="ralle">Ich habe alle ${t.bis}</button>` : ''}<button class="knopf haupt" data-a="ranlegen">Ins Regal stellen</button></div>`);
}
async function reiheAnlegen(alle) {
  const t = neueReihe, z = alle ? Array.from({ length: t.bis }, (_, i) => i + 1) : bereiche($('#rb').value); if (!z.length) { toast('Trag ein, welche Bände du hast, z. B. 1-20.'); return $('#rb').focus(); }
  const r = { id: id(), name: t.name, autor: t.autor || '', genre: t.genre || '', art: t.art || 'manga', baende: t.baende || {}, bis: Math.max(t.bis || 0, +($('#rbis')?.value || 0), t.bis ? 0 : z.at(-1)) };
  const bes = +($('#rbes [aria-pressed=true]').dataset.v), st = $('#rgel').checked ? 'gelesen' : 'neu'; await sichereReihe(r); await bandDazu(r, z, { besitz: bes, status: st });
  toast(z.length === 1 ? '1 Band steht im Regal' : z.length + ' Bände stehen im Regal'); zu();
}
async function bandDazu(r, z, extra = {}) {
  const da = new Map([...B.values()].filter(b => b.rid === r.id).map(b => [b.band, b])), neu = [];
  for (const n of z) { const a = da.get(n); if (a && !a.wunsch) continue; if (a) { delete a.wunsch; neu.push(a); continue; } const d = dBand(r, n); neu.push({ id: id() + n, isbn: d.isbn || '', titel: d.titel || '', unter: '', autor: r.autor, verlag: '', jahr: d.jahr || null, seiten: d.seiten || null, preis: d.preis || null, art: r.art, rid: r.id, band: n, status: 'neu', besitz: 0, am: heuteIso(), ...extra }); }
  if (neu.length) await sichere(...neu); if (Math.max(0, ...z) > r.bis) { r.bis = Math.max(...z); await sichereReihe(r); } if (neu.length) pruefeKomplett(r.id); return neu;
}
/* Buch aus der Suche oder vom Scanner speichern; legt die Reihe an, wenn nötig */
async function einstellen(d, wunsch, alt) {
  let rid = '';
  if (d.reihe && d.band) { let r = findeReihe(d.reihe); if (!r) { r = { id: id(), name: d.reihe, autor: d.autor, genre: d.genre || '', art: d.art, baende: {}, bis: d.band, unbekannt: true }; await sichereReihe(r); reiheErgaenzen(r); } else if (d.band > r.bis) { r.bis = d.band; await sichereReihe(r); } rid = r.id; }
  const b = { status: 'neu', besitz: 0, ...(alt || {}), id: alt?.id || id(), isbn: d.isbn || '', titel: d.titel || '', unter: d.unter || '', autor: d.autor || '', verlag: d.verlag || '', jahr: d.jahr || null, seiten: d.seiten || null, preis: d.preis || null, genre: d.genre || alt?.genre || '', art: d.art || 'buch', rid, band: rid ? d.band : null, am: alt?.am || heuteIso() };
  delete b.offen; if (wunsch) b.wunsch = 1; else delete b.wunsch; await sichere(b); if (rid && !wunsch) pruefeKomplett(rid); coverHolen(); return b;
}
async function reiheErgaenzen(r) {
  try { const l = await sucheReihen(r.name), t = l.find(x => x.k === schluessel(r.name)); if (!t || !R.has(r.id)) return 0; const alt = r.bis; r.baende = { ...r.baende, ...t.baende }; r.bis = Math.max(r.bis, t.bis); r.autor ||= t.autor; r.genre ||= t.genre; delete r.unbekannt; await sichereReihe(r); pruefeKomplett(r.id);
    const fuell = vonReihe(r.id).filter(b => !b.isbn && r.baende[b.band]?.isbn); fuell.forEach(b => { const d = r.baende[b.band]; b.isbn = d.isbn; b.titel ||= d.titel; b.preis ||= d.preis; b.seiten ||= d.seiten; b.cover = 0; }); if (fuell.length) await sichere(...fuell);
    if (!offen()) zeig(); return r.bis - alt; } catch { return -1; }
}
function bAendern(b, neu) {
  const r = R.get(b.rid), f = (k, n, a = '') => `<label>${n}<input name="${k}" value="${h(b[k])}" ${a} autocomplete="off"></label>`;
  blatt(neu ? 'Selbst eintragen' : 'Buch ändern', `<form id="form" data-id="${neu ? '' : b.id}">${f('titel', r ? 'Titel des Bandes' : 'Titel')}${f('autor', 'Autor')}<div class="zwei"><label>Reihe<input name="reihe" value="${h(r?.name)}" list="rl" autocomplete="off"></label>${f('band', 'Band', 'inputmode="numeric"')}${f('verlag', 'Verlag')}${f('jahr', 'Jahr', 'inputmode="numeric"')}${f('seiten', 'Seiten', 'inputmode="numeric"')}${f('preis', 'Ladenpreis in €', 'inputmode="decimal"')}</div>${f('ort', 'Wo steht es?', 'placeholder="z. B. Wohnzimmer, Regal 2"')}${f('isbn', 'ISBN', 'inputmode="numeric"')}
  <label>Art<select name="art"><option value="buch" ${b.art === 'buch' ? 'selected' : ''}>Buch</option><option value="manga" ${b.art === 'manga' ? 'selected' : ''}>Manga</option></select></label><datalist id="rl">${[...R.values()].map(r => `<option value="${h(r.name)}">`).join('')}</datalist><button class="knopf haupt voll" style="margin-top:18px">Speichern</button></form>`);
}
document.addEventListener('submit', async e => {
  e.preventDefault(); if (e.target.id !== 'form') return; const o = Object.fromEntries(new FormData(e.target)), alt = B.get(e.target.dataset.id), n = s => parseInt(s, 10) || null;
  if (!o.titel.trim() && !(o.reihe.trim() && n(o.band))) return toast('Ein Titel fehlt noch.');
  const isbn = o.isbn.trim() ? isbn13(o.isbn) : ''; if (o.isbn.trim() && !isbn) return toast('Die ISBN stimmt nicht ganz. Prüf die Ziffern.');
  if (o.reihe.trim() && !n(o.band)) return toast('Bei einer Reihe fehlt noch die Bandnummer.');
  const d = { ...o, titel: o.titel.trim(), reihe: o.reihe.trim(), isbn, band: n(o.band), jahr: n(o.jahr), seiten: n(o.seiten), preis: parseFloat(o.preis.replace(',', '.')) || null };
  if (alt) B.delete(alt.id); const dop = doppelt(d); if (alt) B.set(alt.id, alt); if (dop) return toast(name(dop) + ' gibt es schon.');
  if (alt && alt.isbn !== isbn && alt.cover !== 1) alt.cover = 0;
  const b = await einstellen(d, alt?.wunsch, { ...(alt || {}), ort: o.ort.trim() }); toast('Gespeichert'); bBuch(b);
});
function frag(t, ja, a) { blatt(t, `<div class="knoepfe"><button class="knopf" data-a="zu">Abbrechen</button><button class="knopf rot" ${a}>${ja}</button></div>`); }

/* ---------- Scanner ---------- */
let strom, scanAn = false, fund = null, letzter = '', letzteZeit = 0, zaehler = 0, zx;
function sfuss(t = '') {
  $('#sfuss').innerHTML = (t || '<p class="leise">Der Strichcode mit 978 am Anfang ist der richtige. Er steht meist hinten auf dem Buch.</p>') + `<label class="schalter" style="margin-top:10px"><input type="checkbox" id="serie" ${S.serie ? 'checked' : ''}>Ohne Nachfrage ins Regal stellen</label><button class="knopf voll" style="margin-top:6px" data-a="scantipp">ISBN eintippen</button>`;
}
async function scannen() {
  const d = $('#scan'); if ($('#blatt').open) $('#blatt').close(); d.showModal(); if (!history.state?.b) history.pushState({ b: 1 }, ''); zaehler = 0; fund = null; letzter = ''; sfuss();
  try { strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
  catch { return sfuss('<p><b>Die Kamera ist nicht freigegeben.</b> Erlaube sie in den Einstellungen des Browsers für diese App oder tipp die ISBN ein.</p>'); }
  if (!d.open) return strom.getTracks().forEach(t => t.stop());
  const v = $('#video'); v.srcObject = strom; await v.play().catch(() => {}); $('#licht').hidden = !strom.getVideoTracks()[0].getCapabilities?.().torch; scanAn = true;
  let lies; if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats().catch(() => [])).includes('ean_13')) { const e = new BarcodeDetector({ formats: ['ean_13'] }); lies = async () => (await e.detect(v)).map(x => x.rawValue); }
  else { if (!window.ZXing) await new Promise(ok => { const s = document.createElement('script'); s.src = 'zxing.js'; s.onload = s.onerror = ok; document.head.append(s); }); if (!window.ZXing) return sfuss('<p>Der Strichcode-Leser lädt nicht. Tipp die ISBN ein.</p>'); lies = zxLeser(v); }
  while (scanAn) { try { for (const c of await lies()) await gefunden(c); } catch {} await new Promise(ok => setTimeout(ok, 120)); }
}
function zxLeser(v) {
  const Z = ZXing, m = new Z.MultiFormatReader(); m.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13]], [Z.DecodeHintType.TRY_HARDER, true]])); const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  return async () => { if (!v.videoWidth) return []; const f = Math.min(1, 1100 / v.videoWidth); c.width = v.videoWidth * f; c.height = v.videoHeight * f; x.drawImage(v, 0, 0, c.width, c.height); try { return [m.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)))).getText()]; } catch { return []; } };
}
const stopp = () => { scanAn = false; strom?.getTracks().forEach(t => t.stop()); strom = null; };
async function gefunden(code) {
  const i = isbn13(code), jetzt = Date.now(); if (!i || (i === letzter && jetzt - letzteZeit < 6000)) { if (i) letzteZeit = jetzt; return; } letzter = i; letzteZeit = jetzt; navigator.vibrate?.(40); await zeigFund(i);
}
async function zeigFund(i) {
  const kart = (k, t, b, kn = '') => sfuss(`<p class="hinweis ${k}">${t}</p>${b ? `<div class="zeile" style="border:0;padding-top:0">${bild(b)}<div><b>${h(b.rid === undefined && b.reihe && b.band ? b.reihe + ' ' + b.band : name(b))}</b><span class="klein leise">${h([b.rid || b.band ? b.titel : '', b.autor, b.preis && euro(b.preis)].filter(Boolean).join(', '))}</span></div></div>` : ''}${kn}`);
  const schon = [...B.values()].find(b => b.isbn === i); if (schon && !schon.wunsch) { navigator.vibrate?.([80, 60, 80]); return kart('halt', 'Hast du schon', schon); }
  sfuss('<p class="hinweis">Schlage nach …</p>'); let d;
  try { d = await perIsbn(i); } catch { const b = { id: id(), isbn: i, titel: 'ISBN ' + i, autor: '', art: 'buch', rid: '', band: null, status: 'neu', besitz: 0, am: heuteIso(), offen: 1 }; fund = { offen: b }; return kart('', 'Kein Netz', b, '<button class="knopf haupt voll" data-a="fundda">Trotzdem merken, später nachschlagen</button>'); }
  if (!d) { fund = { leer: i }; return kart('', 'Kein Eintrag zu ' + i, null, '<button class="knopf haupt voll" data-a="fundselbst">Selbst eintragen</button>'); }
  const dop = doppelt(d); if (dop && !dop.wunsch) { navigator.vibrate?.([80, 60, 80]); return kart('halt', 'Hast du schon', dop); } fund = { d, dop };
  if (S.serie) return fundRein(false); kart('', dop ? 'Steht auf deiner Wunschliste' : 'Hast du noch nicht', { ...d, id: 'x' }, `<div class="knoepfe" style="margin-top:4px"><button class="knopf haupt" data-a="fundda">Ins Regal</button>${dop ? '' : '<button class="knopf" data-a="fundwunsch">Wunschliste</button>'}</div>`);
}
async function fundRein(wunsch) {
  const f = fund; if (!f) return; fund = null; if (f.offen) { await sichere(f.offen); zaehler++; return sfuss('<p class="hinweis gut">Gemerkt</p>'); }
  const b = await einstellen(f.d, wunsch, f.dop); zaehler++; sfuss(`<p class="hinweis gut">${h(name(b))} ${wunsch ? 'steht auf der Wunschliste' : 'steht im Regal'}</p><p class="leise klein">${zaehler === 1 ? '1 Buch' : zaehler + ' Bücher'} in diesem Durchgang</p>`);
}

/* ---------- Sicherung ---------- */
async function sichern() {
  const eig = {}, rue = {}, alsText = bl => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(bl); });
  for (const b of B.values()) { if (b.eigen) { const bl = await bildBlob(b.id); if (bl) eig[b.id] = await alsText(bl); } if (b.ruecken) { const bl = await bildBlob(b.id + ':r'); if (bl) rue[b.id] = await alsText(bl); } }
  const t = JSON.stringify({ app: 'buecherregal', v: 1, am: heuteIso(), buecher: [...B.values()], reihen: [...R.values()], einstellungen: S, fotos: eig, ruecken: rue }), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = 'Buecherregal ' + heuteIso() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); S.gesichert = heuteIso(); await sichereS(); toast('Sicherung liegt in deinen Downloads'); zeig();
}
function datei(accept, f, kamera) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && f(i.files[0]); i.click(); }
let einlesen;
async function lesSicherung(f) {
  let d; try { d = JSON.parse(await f.text()); if (d.app !== 'buecherregal' || !Array.isArray(d.buecher) || !Array.isArray(d.reihen)) throw 0; } catch { return toast('Das ist keine Sicherung aus dieser App.'); }
  einlesen = d; if (!B.size) return uebernimm(); blatt('Sicherung einlesen', `<p>In der Datei vom ${h(datum(d.am))} stehen ${d.buecher.length} Bücher, in der App ${B.size}. Ersetzen löscht den jetzigen Stand auf diesem Gerät.</p><div class="knoepfe"><button class="knopf haupt" data-a="dazutun">Nur Neues dazutun</button><button class="knopf rot" data-a="ersetzen">Alles ersetzen</button></div>`);
}
const nurFarbe = f => /^#[0-9a-f]{6}$/i.test(f || '') ? f : '';
async function uebernimm(ersetzen) {
  const d = einlesen; if (!d) return; einlesen = null; if (ersetzen) { await schreib(s => ['buch', 'reihe', 'bild'].forEach(n => s(n).clear())); B.clear(); R.clear(); bilder.clear(); }
  const plan = new Map(), reihen = [], neu = [], int = v => Number.isFinite(+v) && v !== null && v !== '' ? +v : null;
  for (const r of d.reihen) { const da = findeReihe(r.name); if (da) { plan.set(r.id, da.id); continue; } const n = { ...r, id: id(), name: String(r.name), bis: Math.min(int(r.bis) || 0, 999), baende: r.baende || {} }; plan.set(r.id, n.id); R.set(n.id, n); reihen.push(n); }
  for (const b of d.buecher) { const rid = plan.get(b.rid) || '', n = { ...b, id: id(), rid, band: rid ? int(b.band) : null, seiten: int(b.seiten), preis: int(b.preis), jahr: int(b.jahr), sterne: int(b.sterne), bezahlt: int(b.bezahlt), isbn: isbn13(b.isbn), titel: String(b.titel || ''), autor: String(b.autor || ''), farbe: nurFarbe(b.farbe), cover: 0 }; delete n.eigen; delete n.ruecken; if (rid && !n.band) continue; if ([...B.values()].some(x => (n.isbn && x.isbn === n.isbn) || (rid && x.rid === rid && x.band === n.band))) continue; B.set(n.id, n); neu.push([n, d.fotos?.[b.id], d.ruecken?.[b.id], +b.ruecken]); }
  if (d.einstellungen?.personen?.length === 2 && ersetzen !== false) S.personen = d.einstellungen.personen.map(String);
  await schreib(s => { reihen.forEach(r => s('reihe').put(r, r.id)); neu.forEach(([b]) => s('buch').put(b, b.id)); s('kv').put(S, 'einstellungen'); });
  for (const [b, f] of neu) if (/^data:image\//.test(f || '')) { try { await setzeBild(b, await (await fetch(f)).blob()); b.eigen = 1; await sichere(b); } catch {} }
  for (const [b, , r, v] of neu) if (/^data:image\//.test(r || '') && v > 0 && v < 2) { try { const bl = await (await fetch(r)).blob(); b.ruecken = v; await schreib(s => { s('bild').put(bl, b.id + ':r'); s('buch').put(b, b.id); }); } catch { delete b.ruecken; } }
  toast(neu.length + ' Bücher eingelesen'); offen() ? zu() : schliess();
}

/* ---------- Tippen ---------- */
const A = {
  tab: e => { tab = e.dataset.t; scrollTo(0, 0); zeig(); }, filter: e => { filter = e.dataset.f; if (filter === 'alle') genreF = ''; const l = $('.chips').scrollLeft; zeig(); $('.chips').scrollLeft = l; }, ansicht: () => { S.ansicht = S.ansicht === 'ruecken' ? 'cover' : 'ruecken'; sichereS(); zeig(); },
  genre: e => { genreF = e.dataset.g; filter = 'alle'; wort = ''; tab = 'regal'; scrollTo(0, 0); zeig(); },
  festzu: () => { if (festZustand) zu(); else { $('#fest').close(); $('#blatt').open || $('#scan').open || zeig(); } },
  heutegelesen: async e => { const b = B.get(e.dataset.id); b.leseAm = heuteIso(); await sichere(b); toast('Yuki lässt dich weiterlesen'); const y = $('#blatt').scrollTop; bBuch(b); $('#blatt').scrollTop = y; },
  zu, scan: scannen, scanzu: zu, neu: bNeu, selbst: () => bAendern({ art: 'buch' }, 1), suchen, reiheneu: bReiheNeu, rsuchen, rnimm: e => bReiheBaende(reihentreffer[e.dataset.i]), rselbst: () => bReiheBaende({ name: $('#rname').value.trim(), bis: 0, baende: {} }),
  ranlegen: () => reiheAnlegen(false), ralle: () => reiheAnlegen(true), rbes: e => $('#rbes').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e)),
  nimm: async e => { const d = treffer[e.dataset.i]; e.disabled = true; const b = await einstellen(d, false, doppelt(d)); toast(name(b) + ' steht im Regal'); e.replaceWith(Object.assign(document.createElement('b'), { textContent: 'Hast du', className: 'klein' })); },
  buch: e => bBuch(B.get(e.dataset.id)), reihe: e => bReihe(R.get(e.dataset.r)), luecke: e => bLuecke(R.get(e.dataset.r), +e.dataset.n),
  bandda: async e => { const r = R.get(e.dataset.r); await bandDazu(r, [+e.dataset.n]); toast(r.name + ' ' + e.dataset.n + ' steht im Regal'); zu(); },
  bandwunsch: async e => { const r = R.get(e.dataset.r), n = +e.dataset.n; await bandDazu(r, [n], { wunsch: 1 }); toast(r.name + ' ' + n + ' steht auf der Wunschliste'); zu(); },
  baendedazu: async e => { const r = R.get(e.dataset.r), z = bereiche($('#mehrb').value); if (!z.length) return toast('Trag Bandnummern ein, z. B. 1-40.'); const n = await bandDazu(r, z); toast(n.length ? (n.length === 1 ? '1 Band dazu' : n.length + ' Bände dazu') : 'Die hast du alle schon.'); bReihe(r); },
  gelesenbis: async e => { const r = R.get(e.dataset.r), n = parseInt($('#gelb').value, 10); if (!n) return toast('Bis zu welchem Band?'); const l = vonReihe(r.id).filter(b => b.band <= n && b.status !== 'gelesen'); l.forEach(b => b.status = 'gelesen'); if (l.length) await sichere(...l); toast(l.length === 1 ? '1 Band gelesen' : l.length + ' Bände gelesen'); bReihe(r); },
  reihefrisch: async e => { const r = R.get(e.dataset.r); e.disabled = true; e.textContent = 'Schaue nach …'; const n = await reiheErgaenzen(r); toast(n < 0 ? netzfehler() : n ? (n === 1 ? '1 neuer Band' : n + ' neue Bände') + ' gefunden' : 'Nichts Neues, bis Band ' + r.bis); if ($('#blatt').open) bReihe(r); },
  reiheum: e => { const r = R.get(e.dataset.r); blatt('Reihe ändern', `<label style="margin-top:0">Name<input id="uname" value="${h(r.name)}"></label><label>Bände insgesamt<input id="ubis" inputmode="numeric" value="${r.bis}"></label><div class="knoepfe"><button class="knopf haupt" data-a="reihesich" data-r="${r.id}">Speichern</button><button class="knopf rot" data-a="reiheweg" data-r="${r.id}">Reihe löschen</button></div>`); },
  reihesich: async e => { const r = R.get(e.dataset.r), n = $('#uname').value.trim(), d = findeReihe(n); if (!n) return toast('Der Name fehlt.'); if (d && d !== r) return toast('So heißt schon eine andere Reihe.'); if (schluessel(n) !== schluessel(r.name)) r.alias = [...(r.alias || []), schluessel(r.name)]; r.name = n; r.bis = Math.max(0, ...vonReihe(r.id).map(b => b.band), Math.min(999, parseInt($('#ubis').value, 10) || 0)); await sichereReihe(r); toast('Gespeichert'); bReihe(r); },
  reiheweg: e => { const r = R.get(e.dataset.r); frag(`${r.name} mit ${vonReihe(r.id).length} Bänden löschen?`, 'Endgültig löschen', `data-a="reiheweg2" data-r="${r.id}"`); },
  reiheweg2: async e => { const r = R.get(e.dataset.r); for (const b of [...B.values()].filter(b => b.rid === r.id)) await loesche(b); R.delete(r.id); await schreib(s => s('reihe').delete(r.id)); toast('Reihe gelöscht'); zu(); },
  setz: async e => { const b = B.get(e.dataset.id), f = e.dataset.f; b[f] = f === 'besitz' ? +e.dataset.v : e.dataset.v; if (f === 'status') { if (b.status === 'gelesen') b.gelesenAm = heuteIso(); else delete b.gelesenAm; if (b.status === 'lese') b.leseAm = heuteIso(); } await sichere(b); const y = $('#blatt').scrollTop; bBuch(b); $('#blatt').scrollTop = y; },
  stern: async e => { const b = B.get(e.dataset.id), v = +e.dataset.v; b.sterne = b.sterne === v ? 0 : v; await sichere(b); const y = $('#blatt').scrollTop; bBuch(b); $('#blatt').scrollTop = y; },
  leihen: async e => { const w = $('#leihwer').value.trim(); if (!w) { toast('Wem leihst du es?'); return $('#leihwer').focus(); } const b = B.get(e.dataset.id); b.leih = { wer: w, seit: heuteIso() }; await sichere(b); toast('Verliehen an ' + w); bBuch(b); },
  zurueck: async e => { const b = B.get(e.dataset.id); delete b.leih; await sichere(b); toast(name(b) + ' ist zurück'); $('#blatt').open ? bBuch(b) : zeig(); },
  aendern: e => bAendern(B.get(e.dataset.id)), weg: e => { const b = B.get(e.dataset.id); frag(name(b) + ' aus dem Regal nehmen?', 'Ja, entfernen', `data-a="weg2" data-id="${b.id}"`); }, weg2: async e => { const b = B.get(e.dataset.id); await loesche(b); toast('Entfernt'); zu(); },
  foto: e => { const b = B.get(e.dataset.id); datei('image/*', async f => { try { await setzeBild(b, f); b.eigen = 1; await sichere(b); bBuch(b); } catch { toast('Das Bild lässt sich nicht lesen.'); } }); },
  gekauft: async e => { const b = B.get(e.dataset.id); delete b.wunsch; b.am = heuteIso(); await sichere(b); pruefeKomplett(b.rid); toast(name(b) + ' steht im Regal'); zeig(); }, wunschweg: async e => { await loesche(B.get(e.dataset.id)); zeig(); },
  teilen: async () => { const w = [...B.values()].filter(b => b.wunsch && !b.rid).map(b => '- ' + [b.titel, b.autor].filter(Boolean).join(', ')), l = [...R.values()].filter(r => vonReihe(r.id).length || [...B.values()].some(b => b.rid === r.id)).map(r => [r, fehlend(r)]).filter(x => x[1].length).map(([r, f]) => `- ${r.name}: Band ${kurz(f)}`), t = 'Diese Bücher fehlen mir noch:\n' + [...w, ...l].join('\n'); try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('Liste kopiert'); } } catch (x) { if (x.name !== 'AbortError') toast('Teilen hat nicht geklappt.'); } },
  sichern, sicherungrein: () => datei('.json,application/json', lesSicherung), dazutun: () => uebernimm(false), ersetzen: () => uebernimm(true),
  fundda: () => fundRein(false), fundwunsch: () => fundRein(true), fundselbst: () => { const i = fund.leer; stopp(); $('#scan').close(); bAendern({ art: 'buch', isbn: i }, 1); },
  scantipp: () => { sfuss(`<label style="margin:0">ISBN<input id="tipp" inputmode="numeric" autocomplete="off" placeholder="978…"></label><button class="knopf haupt voll" style="margin-top:10px" data-a="scantipp2">Nachschlagen</button>`); $('#tipp').focus(); }, scantipp2: () => { const i = isbn13($('#tipp').value); if (!i) return toast('Die ISBN stimmt nicht ganz. Prüf die Ziffern.'); zeigFund(i); },
  licht: async () => { const t = strom?.getVideoTracks()[0]; if (!t) return; t._an = !t._an; await t.applyConstraints({ advanced: [{ torch: t._an }] }).catch(() => {}); }
};
document.addEventListener('click', e => { const k = e.target.closest('[data-a]'); if (k && !k.disabled) A[k.dataset.a]?.(k); });
document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const k = { such: 'suchen', rname: 'rsuchen', rb: 'ranlegen', mehrb: 'baendedazu', gelb: 'gelesenbis', tipp: 'scantipp2', leihwer: 'leihen' }[e.target.id]; if (k) { e.preventDefault(); $(`[data-a="${k}"]`)?.click(); } });
let wt; document.addEventListener('input', e => { if (e.target.id === 'wort') { wort = e.target.value; clearTimeout(wt); wt = setTimeout(faecher, 160); } });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'serie') { S.serie = t.checked; sichereS(); } else if (t.id === 'p0' || t.id === 'p1') { S.personen[+t.id[1]] = t.value.trim() || ['Ich', 'Partner'][+t.id[1]]; sichereS(); } else if (t.id === 'genref') { genreF = t.value; const l = $('.chips').scrollLeft; zeig(); $('.chips').scrollLeft = l; }
  else if (t.id === 'rgenre') { const r = R.get(t.dataset.r); r.genre = t.value; sichereReihe(r); toast('Gespeichert'); }
  else if (t.id === 'rpreis') { const p = betrag(t.value), l = vonReihe(t.dataset.r); if (p === null) return t.value && toast('Trag einen Betrag ein, z. B. 5 oder 4,50.'); l.forEach(b => b.bezahlt = p); sichere(...l).then(() => { toast(l.length + ' Bände für je ' + euro(p)); if ($('#rpreis')) { const y = $('#blatt').scrollTop; bReihe(R.get(t.dataset.r)); $('#blatt').scrollTop = y; } }); }
  else if (t.dataset.e) { const b = B.get(t.dataset.id); if (!b) return;
    if (t.dataset.e === 'bezahlt') { const p = betrag(t.value); if (p === null && t.value.trim()) return toast('Trag einen Betrag ein, z. B. 5 oder 4,50.'); if (p === null) delete b.bezahlt; else b.bezahlt = p; return sichere(b); }
    if (t.dataset.e === 'genre' && b.rid) { const r = R.get(b.rid); r.genre = t.value; return sichereReihe(r); } b[t.dataset.e] = t.dataset.e === 'seite' ? parseInt(t.value, 10) || '' : t.value.trim(); if (t.dataset.e === 'seite') b.leseAm = heuteIso(); sichere(b); } });
addEventListener('online', () => { nachschlagen(); coverHolen(); });

(async () => {
  try { db = await auf(); } catch { $('#main').innerHTML = '<div class="leerseite"><h2>Kein Speicher</h2><p>Der Browser lässt hier nichts speichern. Öffne die App nicht im privaten Fenster.</p></div>'; return; }
  [B, R] = await Promise.all([alleAus('buch'), alleAus('reihe')]); Object.assign(S, (await alleAus('kv')).get('einstellungen') || {});
  if (history.state?.b) history.replaceState(null, ''); zeig(); navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const alt = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10); for (const b of B.values()) if (b.cover === 2 && (b.coverAm || '') < alt) b.cover = 0;
  await nachschlagen(); coverHolen(); for (const r of R.values()) if (r.unbekannt) await reiheErgaenzen(r);
})();
