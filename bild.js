/* Das ganze Regal als Bild zum Teilen. Alles wird auf dem Gerät gezeichnet, Preise stehen nicht drauf. */
const dunkel = () => matchMedia('(prefers-color-scheme:dark)').matches;
function regalFarben(namen) { const e = document.createElement('i'); document.body.append(e); const o = {}; for (const n of namen) { e.style.color = ''; e.style.color = `var(--${n})`; o[n] = getComputedStyle(e).color; } e.remove(); return o; }
function svgBild(s, b, ho, kante = '#0000') {
  const stil = `<style>svg{color-scheme:${dunkel() ? 'dark' : 'light'};--kante:${kante};fill:none;stroke-linecap:round;stroke-linejoin:round}.katze{stroke:none;stroke-width:1.2;--schatten:color-mix(in srgb,var(--weiss) 84%,#5b3a1e);--strich:color-mix(in srgb,var(--fell) 78%,#d9b99b);--ohr:color-mix(in srgb,var(--fell) 84%,#000)}.wach{opacity:0}</style>`;
  const t = s.replace(/^<svg ([^>]*)>/, (_, a) => `<svg ${/xmlns=/.test(a) ? '' : 'xmlns="http://www.w3.org/2000/svg" '}${a.replace(/ (width|height)="[^"]*"/g, '')} width="${Math.round(b)}" height="${Math.round(ho)}">${stil}`);
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('SVG')); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t); });
}
const seiten = s => { const [, , b, ho] = s.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number); return ho / b; };
function regalBuecher() {
  const a = mein(), o = [], reihen = [...new Set(a.filter(b => b.rid).map(b => b.rid))].map(i => R.get(i)).sort((x, y) => x.name.localeCompare(y.name, 'de'));
  for (const r of reihen) o.push(vonReihe(r.id));
  const e = a.filter(b => !b.rid).sort((x, y) => (x.autor || '').split(' ').pop().localeCompare((y.autor || '').split(' ').pop(), 'de'));
  for (const k of ['buch', 'manga']) o.push(e.filter(b => b.art === k));
  return o.filter(l => l.length);
}
async function regalBild() {
  await Promise.all(['650 80px Outfit', '400 40px Outfit', '700 condensed 30px Archivo', '800 condensed 30px Archivo'].map(f => document.fonts.load(f, 'Äg1')));
  const F = regalFarben(['wand', 'wand2', 'wandtext', 'wandleise', 'holz', 'holzh', 'holzd', 'in1', 'in2', 'kante', 'rahmen']), W = 1080, RAND = 34, POST = 26, INNEN = W - 2 * (RAND + POST) - 28, KOPF = 430, zeit = jahreszeit();
  const gruppen = regalBuecher(), unten = tier('unten'), tb = S.design.unten.form === 'hase' ? 118 : 142;
  /* Bücher auf Bretter verteilen, so groß wie möglich, aber nicht höher als ein Handybild */
  const packe = k => { const z = [[]]; let x = 0; const dazu = (b, t) => { if (x + b > INNEN && z.at(-1).length) { z.push([]); x = 0; } z.at(-1).push({ ...t, x, b }); x += b; };
    gruppen.forEach((g, i) => { if (i && x) x += 9 * k; g.forEach(b => dazu((b.rid ? 25 : Math.max(26, Math.min(46, 20 + (b.seiten || 220) / 18))) * k + 1.5, { buch: b })); });
    if (unten) { if (x) x += 14 * k; dazu(tb * k, { tier: true }); } return z; };
  let k = 3, z = packe(k); while (k > 1.15 && KOPF + z.length * 172 * k + 60 > 1920) { k -= .05; z = packe(k); }
  if (z.length > 1 && z.at(-1).length === 1 && z.at(-1)[0].tier) for (let q = k; q > k * .84; q -= .03) { const y = packe(q); if (y.length < z.length) { k = q; z = y; break; } } // lieber etwas kleiner als ein Brett nur fürs Tier
  if (KOPF + z.length * 172 * k > 7600) { k = .85; z = packe(k); }
  const FACH = Math.round(152 * k), BRETT = Math.round(20 * k), LUFT = mitKette(zeit) ? Math.max(0, Math.round(58 - 24 * k)) : 0, H = KOPF + 26 + LUFT + z.length * (FACH + BRETT) + 54, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const verl = (x0, y0, x1, y1, ...s) => { const g = x.createLinearGradient(x0, y0, x1, y1); s.forEach(([p, f]) => g.addColorStop(p, f)); return g; }, kiste = (a, b, w, ho, f) => { x.fillStyle = f; x.fillRect(a, b, w, ho); };
  kiste(0, 0, W, H, F.wand); kiste(0, 0, W, KOPF, F.wand2);
  /* Kopf: Fenster, Tier, Topf, Überschrift */
  const oben = tier('oben'), topfS = zeit ? TOPF[zeit] : pflanze, fb = oben ? 520 : 300, fx = W - 52 - fb, tx = 62;
  if (zeit) { const fy = 46; x.fillStyle = F.rahmen; x.beginPath(); x.roundRect(fx, fy, fb, KOPF - fy, [16, 16, 0, 0]); x.fill(); const gx = fx + 17, gy = fy + 17, gb = fb - 34, gh = KOPF - gy; x.save(); x.beginPath(); x.rect(gx, gy, gb, gh); x.clip(); const m = Math.max(gb / 200, gh / 150); x.drawImage(await svgBild(szene(zeit), 200 * m, 150 * m), gx + (gb - 200 * m) / 2, gy + gh - 150 * m, 200 * m, 150 * m); x.restore(); kiste(fx + fb / 2 - 6, gy, 12, gh, F.rahmen); kiste(gx, gy + gh * .4, gb, 10, F.rahmen); }
  const ph = 208, pb = ph / seiten(topfS); x.drawImage(await svgBild(topfS, pb, ph), W - 82 - pb, KOPF - ph, pb, ph);
  if (oben) { const b = S.design.oben.form === 'hase' ? 252 : 298, ho = b * seiten(oben); x.drawImage(await svgBild(oben, b, ho, F.kante), fx + 34, KOPF - ho + 2, b, ho); }
  x.fillStyle = F.wandtext; x.textBaseline = 'alphabetic'; const breit = fx - tx - 24; let g = 86, zl;
  do { x.font = `650 ${g}px Outfit`; zl = ['']; for (const w of S.design.titel.split(' ')) { const t = (zl.at(-1) + ' ' + w).trim(); if (zl.at(-1) && x.measureText(t).width > breit) zl.push(w); else zl[zl.length - 1] = t; } g -= 4; } while (g > 30 && (zl.length > 3 || zl.some(t => x.measureText(t).width > breit))); g += 4;
  const n = mein().length, gel = mein().filter(b => b.status === 'fertig' || b.status === 'gelesen').length; let y = KOPF - 58 - (gel ? 48 : 0) - 62 - (zl.length - 1) * g * 1.06; zl.forEach((t, i) => x.fillText(t, tx, y + i * g * 1.06));
  x.fillStyle = F.wandleise; x.font = '400 40px Outfit'; x.fillText(anzahl(n), tx, KOPF - 58 - (gel ? 48 : 0)); if (gel) x.fillText(zahlDe(gel) + ' gelesen', tx, KOPF - 58);
  /* Regal */
  const kuerze = (t, m) => { if (x.measureText(t).width <= m) return t; while (t && x.measureText(t + '…').width > m) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  y = KOPF + 26; const li = RAND + POST, br = W - 2 * li;
  const sch = verl(0, H - 60, 0, H - 14, [0, '#0005'], [1, '#0000']); kiste(RAND + 8, H - 56, W - 2 * RAND - 16, 42, sch);
  if (LUFT) { kiste(RAND, y, W - 2 * RAND, LUFT + 1, F.holz); kiste(li, y, br, LUFT + 1, F.in1); y += LUFT; } // Platz für die Lichterkette
  for (const reihe of z) {
    kiste(RAND, y, W - 2 * RAND, FACH + BRETT, F.holz); kiste(li, y, br, FACH, verl(0, y, 0, y + FACH, [0, F.in1], [1, F.in2])); kiste(li, y, br, FACH, verl(li, 0, li + br, 0, [0, '#0003'], [.07, '#0000'], [.93, '#0000'], [1, '#0002']));
    for (const t of reihe) {
      const bx = li + 14 + t.x;
      if (t.tier) { const ho = t.b * seiten(unten); x.drawImage(await svgBild(unten, t.b, ho, F.kante), bx, y + FACH - ho + 1, t.b, ho); continue; }
      const b = t.buch, w = t.b - 1.5, ho = (b.rid ? 128 : 118 + streu(b.id) % 22) * k, by = y + FACH - ho, f = farbe(b);
      x.save(); x.beginPath(); x.roundRect(bx, by, w, ho, [2 * k, 2 * k, 0, 0]); x.clip(); kiste(bx, by, w, ho, f); kiste(bx, by, w, ho, verl(0, by, 0, by + ho, [0, '#0000'], [1, '#0003'])); kiste(bx, by, w, ho, verl(bx, 0, bx + w, 0, [0, '#0004'], [.16, '#fff3'], [.38, '#fff0'], [.7, '#0000'], [1, '#0004']));
      x.fillStyle = hell(f) ? '#17130a' : '#fff'; x.textBaseline = 'middle';
      if (b.band) { x.font = `800 condensed ${12.5 * k}px Archivo`; x.textAlign = 'center'; x.fillText(b.band, bx + w / 2, by + ho - 13 * k, w - 3 * k); }
      x.translate(bx + w / 2, by + 11 * k); x.rotate(Math.PI / 2); x.textAlign = 'left'; x.font = `700 condensed ${12.5 * k}px Archivo`; x.fillText(kuerze(b.rid ? R.get(b.rid).name : b.titel || 'Ohne Titel', ho - (b.band ? 36 : 18) * k), 0, 0); x.restore();
    }
    const u = y + FACH; kiste(RAND, u, W - 2 * RAND, BRETT, verl(0, u, 0, u + BRETT, [0, F.holzh], [.2, F.holz], [1, F.holzd])); y = u + BRETT;
    if (reihe !== z.at(-1)) kiste(li, y, br, 14, verl(0, y, 0, y + 14, [0, '#0005'], [1, '#0000']));
  }
  x.fillStyle = verl(0, KOPF, 0, KOPF + 28, [0, F.holzh], [1, F.holz]); x.beginPath(); x.roundRect(RAND - 16, KOPF, W - 2 * RAND + 32, 28, [6, 6, 0, 0]); x.fill();
  if (mitKette(zeit)) { const m = 1.9, bs = await Promise.all(KETTE.map(s => svgBild(s, 96 * m, 24 * m))); const n = Math.floor(br / (96 * m)), e = br / n; for (let i = 0; i < n; i++) bs.forEach(b => x.drawImage(b, li + i * e, KOPF + 26, e, 24 * m)); }
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Bild')), 'image/jpeg', .92));
}
let regalDatei = null, regalUrl = '';
Object.assign(A, {
  regalbild: async () => {
    if (!mein().length) return toast('Dein Regal ist noch leer.');
    blatt('Dein Regal als Bild', '<p class="leise">Einen Moment, das Bild wird gezeichnet …</p>');
    try {
      regalDatei = new File([await regalBild()], 'Unser Regal ' + heuteIso() + '.jpg', { type: 'image/jpeg' });
      URL.revokeObjectURL(regalUrl); regalUrl = URL.createObjectURL(regalDatei); const kann = navigator.canShare?.({ files: [regalDatei] });
      if (!$('#blatt').open) return;
      $('#binhalt').innerHTML = $('#binhalt').querySelector('.bkopf').outerHTML + `<img class="regalbild" src="${regalUrl}" alt="Dein ganzes Regal als Bild"><p class="klein leise" style="margin-top:10px">Zu sehen sind deine Bücher, nicht was sie gekostet haben.</p><div class="knoepfe">${kann ? '<button class="knopf haupt" data-a="bildteilen">' + svg('teil') + 'Teilen</button>' : ''}<button class="knopf ${kann ? '' : 'haupt'}" data-a="bildladen">Speichern</button></div>`;
    } catch (e) { console.error(e); $('#blatt').open && A.zu(); toast('Das Bild ließ sich nicht zeichnen. Versuch es noch einmal.'); }
  },
  bildteilen: async () => { try { await navigator.share({ files: [regalDatei] }); } catch (e) { if (e.name !== 'AbortError') toast('Teilen ging nicht. Speichere das Bild und schick es dann.'); } },
  bildladen: () => { const a = document.createElement('a'); a.href = regalUrl; a.download = regalDatei.name; a.click(); toast('Das Bild liegt in deinen Downloads'); }
});
