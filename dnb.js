/* Abfragen bei der Deutschen Nationalbibliothek und Open Library */
const DNB = 'https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&recordSchema=MARC21-xml';
const sauber = s => (s || '').replace(/[\u0080-\u009f]/g, '').replace(/\s+/g, ' ').trim();
const schluessel = s => sauber(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\b(the|der|die|das|and|und)\b/g, ' ').replace(/[^a-z0-9]+/g, '');

function isbn13(roh) {
  let s = String(roh || '').replace(/[^0-9Xx]/g, '').toUpperCase();
  const pz = t => { let q = 0; for (let i = 0; i < 12; i++) q += +t[i] * (i % 2 ? 3 : 1); return String((10 - q % 10) % 10); };
  if (/^\d{9}[\dX]$/.test(s)) {
    let q = 0; for (let i = 0; i < 10; i++) q += (s[i] === 'X' ? 10 : +s[i]) * (10 - i);
    if (q % 11) return ''; s = '978' + s.slice(0, 9); return s + pz(s);
  }
  return /^97[89]\d{10}$/.test(s) && pz(s) === s[12] ? s : '';
}
function jahrAus(s) {
  const v = (s || '').match(/(19|20)\d\d/); if (v) return +v[0];
  const k = (s || '').match(/\b(\d\d)\b/); return k ? (+k[1] > 60 ? 1900 : 2000) + +k[1] : null;
}
const nameDrehen = s => { const [a, b] = sauber(s).split(/,\s*/); return b ? b + ' ' + a : a || ''; };

/* Genre aus der Sachgruppe (Dewey) oder dem Verlagslabel bei Mangas */
const GENRES = ['Action', 'Abenteuer', 'Krimi & Mystery', 'Fantasy', 'Science-Fiction', 'Romantik', 'Comedy', 'Sport', 'Horror', 'Alltag & Drama', 'Geld & Wirtschaft', 'Psychologie', 'Gesellschaft & Politik', 'Geschichte', 'Wissen & Natur', 'Technik & Computer', 'Gesundheit', 'Kochen & Haushalt', 'Ratgeber', 'Kunst & Musik', 'Religion & Philosophie', 'Reise', 'Biografie', 'Roman', 'Kinderbuch', 'Sonstiges'];
const LABEL = [[/^action/i, 'Action'], [/^(mystery|krimi|crime)/i, 'Krimi & Mystery'], [/^fantasy/i, 'Fantasy'], [/^(romance|romantic|love)/i, 'Romantik'], [/^(science.?fiction|sci-?fi)/i, 'Science-Fiction'], [/^(comedy|humou?r|fun)/i, 'Comedy'], [/^horror/i, 'Horror'], [/^adventure|^abenteuer/i, 'Abenteuer'], [/^(drama|slice of life)/i, 'Alltag & Drama'], [/^sports?$/i, 'Sport']];
function genreAus(ddc, labels) {
  for (const l of labels) for (const [r, g] of LABEL) if (r.test(l)) return g;
  const z = (ddc.match(/^\d{3}/) || [''])[0], n = +z; if (!z || n === 741) return '';
  const T = [[0, 9, 'Technik & Computer'], [10, 99, 'Wissen & Natur'], [100, 129, 'Religion & Philosophie'], [130, 139, 'Ratgeber'], [140, 149, 'Religion & Philosophie'], [150, 159, 'Psychologie'], [160, 299, 'Religion & Philosophie'], [330, 339, 'Geld & Wirtschaft'], [300, 399, 'Gesellschaft & Politik'], [500, 599, 'Wissen & Natur'], [610, 619, 'Gesundheit'], [640, 640, 'Kochen & Haushalt'], [641, 649, 'Kochen & Haushalt'], [650, 659, 'Geld & Wirtschaft'], [600, 699, 'Technik & Computer'], [790, 799, 'Sport'], [700, 789, 'Kunst & Musik'], [800, 899, 'Roman'], [910, 919, 'Reise'], [920, 929, 'Biografie'], [900, 999, 'Geschichte'], [400, 499, 'Wissen & Natur']];
  return (T.find(([a, b]) => n >= a && n <= b) || [0, 0, ''])[2];
}

/* Ein MARC-Datensatz -> {isbn,titel,unter,autor,verlag,jahr,seiten,preis,art,reihe,band} */
function lies(rec) {
  const felder = [...rec.children].filter(x => x.localName === 'datafield')
    .map(x => ({ t: x.getAttribute('tag'), s: [...x.children].map(c => [c.getAttribute('code'), sauber(c.textContent)]) }));
  const alle = t => felder.filter(f => f.t === t);
  const w = (f, c) => { const x = f && f.s.find(y => y[0] === c); return x ? x[1] : ''; };
  const t = alle('245')[0], verlag = w(alle('264')[0], 'b').replace(/!$/, ''), umfang = w(alle('300')[0], 'a');
  if (!t) return null;
  const isbn = alle('020').map(f => isbn13(w(f, 'a'))).find(Boolean) || '';
  const preis = alle('020').map(f => (w(f, 'c').match(/EUR\s*(\d+(?:[.,]\d+)?)/) || [])[1]).find(Boolean);
  const art = /^741\.5/.test(w(alle('082')[0], 'a')) || alle('655').some(f => /comic|manga/i.test(w(f, 'a'))) || /manga/i.test(verlag) ? 'manga' : 'buch';
  const seiten = [...umfang.matchAll(/(\d+)\]?(?=\s*(?:Seiten|S\.|ungez|,|\]))/g)].reduce((a, m) => a + +m[1], 0) || +(umfang.match(/\d+/) || [0])[0];
  const o = {
    isbn, titel: w(t, 'a').replace(/^\[.*?\]\s*;\s*/, ''), unter: w(t, 'b'), autor: nameDrehen(w(alle('100')[0] || alle('700')[0], 'a')),
    verlag, jahr: jahrAus(w(alle('264')[0], 'c')), seiten: /Band|Bände/.test(umfang) ? null : seiten || null,
    preis: preis ? +preis.replace(',', '.') : null, art, genre: genreAus(w(alle('082')[0], 'a'), alle('490').map(f => w(f, 'a'))), reihe: '', band: null,
    digital: /online/i.test(umfang), schuber: /schuber|komplettpaket|\bbox\b/i.test(w(t, 'a')) || /Bände/.test(umfang)
  };
  const zahl = s => /episode|staffel|\d{4}/i.test(s) ? null : +((s || '').match(/\d+/) || [0])[0] || null;
  const n = zahl(w(t, 'n'));
  if (n) { o.reihe = o.titel; o.band = n; o.titel = w(t, 'p').split(' / ')[0].replace(/[\s:;/]+$/, ''); }
  else {
    for (const f of [...alle('800').map(f => [w(f, 't'), w(f, 'v')]), ...alle('490').map(f => [w(f, 'a'), w(f, 'v')])]) {
      if (f[0] && zahl(f[1]) && !/^(action|mystery|carlsen|nippon|egmont|romance)/i.test(f[0]) && (art === 'manga' || !/taschen|bücherei|b[uü]cher|reihe|stw|rororo|^dtv|goldmann|ullstein|piper|suhrkamp|fischer|heyne/i.test(f[0]))) { o.reihe = f[0]; o.band = zahl(f[1]); break; }
    }
    const m = o.titel.match(/^(.*?)[\s,:–-]+(?:Band|Bd\.?|Vol\.?)?\s*(\d{1,3})$/i);
    if (m && art === 'manga' && !o.schuber) {
      if (!o.band) { o.reihe = m[1].replace(/[\s,:–-]+$/, ''); o.band = +m[2]; }
      if (o.band === +m[2]) o.titel = '';
    }
  }
  if (o.schuber) { o.reihe = ''; o.band = null; }
  if (!o.titel && !o.reihe) o.titel = w(t, 'a');
  return o;
}
async function dnbSeite(cql, ab = 1, max = 100) {
  const r = await fetch(DNB + '&maximumRecords=' + max + '&startRecord=' + ab + '&query=' + encodeURIComponent(cql), { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('DNB ' + r.status);
  const d = new DOMParser().parseFromString(await r.text(), 'text/xml');
  const el = n => [...d.getElementsByTagNameNS('*', n)];
  return { n: +(el('numberOfRecords')[0]?.textContent || 0), liste: el('record').filter(x => x.getAttribute('type') || [...x.children].some(c => c.localName === 'datafield')).map(lies).filter(Boolean) };
}
async function perIsbn(isbn) {
  let dnbWeg = null;
  try {
    const s = await dnbSeite('num=' + isbn, 1, 5);
    const b = s.liste.find(x => x.isbn === isbn) || s.liste.find(x => !x.digital) || s.liste[0];
    if (b) return { ...b, isbn };
  } catch (e) { dnbWeg = e; }
  try {
    const r = await fetch('https://openlibrary.org/api/books?bibkeys=ISBN:' + isbn + '&format=json&jscmd=data', { signal: AbortSignal.timeout(15000) });
    const d = (await r.json())['ISBN:' + isbn];
    if (d) return { isbn, titel: d.title || '', unter: d.subtitle || '', autor: d.authors?.[0]?.name || '', verlag: d.publishers?.[0]?.name || '', jahr: jahrAus(d.publish_date), seiten: d.number_of_pages || null, preis: null, art: 'buch', reihe: '', band: null };
  } catch (e) { if (dnbWeg) throw dnbWeg; }
  if (dnbWeg) throw dnbWeg;
  return null;
}
const worte = s => sauber(s).replace(/["=<>()%]/g, ' ').split(/\s+/).filter(x => x && !/^(and|or|not|und)$/i.test(x));
async function suche(text) {
  const w = worte(text); if (!w.length) return [];
  const s = await dnbSeite(w.map(x => 'WOE="' + x + '"').join(' and ') + ' and mat=books', 1, 60);
  const da = new Set();
  return s.liste.filter(b => b.isbn && !b.digital && !da.has(b.isbn) && da.add(b.isbn));
}
/* Alle Bände, deren Reihe zum Suchwort passt, nach Reihe gebündelt */
async function sucheReihen(name, fortschritt) {
  const w = worte(name); if (!w.length) return [];
  const cql = w.map(x => 'tit="' + x + '"').join(' and ') + ' and mat=books';
  let s = await dnbSeite(cql); const roh = s.liste;
  for (let ab = 101; ab <= s.n && ab <= 901; ab += 100) { fortschritt?.(Math.min(ab, s.n), s.n); roh.push(...(await dnbSeite(cql, ab)).liste); }
  return buendeln(roh, name);
}
function buendeln(roh, name) {
  const m = new Map(), ziel = schluessel(name), heute = new Date().getFullYear();
  for (const b of roh) {
    if (!b.band || !b.isbn || b.digital || !b.reihe) continue;
    const k = schluessel(b.reihe); if (!k) continue;
    if (!m.has(k)) m.set(k, { namen: {}, genres: {}, autoren: {}, baende: {}, art: b.art });
    const r = m.get(k); r.namen[b.reihe] = (r.namen[b.reihe] || 0) + 1; if (b.autor) r.autoren[b.autor] = (r.autoren[b.autor] || 0) + 1;
    if (b.genre) r.genres[b.genre] = (r.genres[b.genre] || 0) + 1;
    const alt = r.baende[b.band];
    if (!alt || (b.jahr || 0) > (alt.jahr || 0)) r.baende[b.band] = { isbn: b.isbn, titel: b.titel || alt?.titel || '', preis: b.preis || alt?.preis || null, seiten: b.seiten || alt?.seiten || null, jahr: b.jahr, erst: Math.min(b.jahr || 9999, alt?.erst || 9999) };
    else { alt.erst = Math.min(alt.erst, b.jahr || 9999); alt.titel ||= b.titel; alt.preis ||= b.preis; }
  }
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  const gross = s => (s.match(/\p{Lu}/gu) || []).length;
  return [...m.entries()].map(([k, r]) => {
    const da = Object.keys(r.baende).map(Number).filter(n => r.baende[n].erst <= heute || r.baende[n].erst === 9999);
    return { k, name: Object.keys(r.namen).sort((a, b) => gross(b) - gross(a) || b.length - a.length)[0], autor: top(r.autoren), genre: top(r.genres), art: r.art, baende: r.baende, bis: da.length ? Math.max(...da) : 0, n: da.length };
  }).filter(r => r.n).sort((a, b) => (b.k === ziel) - (a.k === ziel) || b.n - a.n).slice(0, 12);
}
if (typeof module !== 'undefined') module.exports = { isbn13, jahrAus, schluessel, buendeln };
