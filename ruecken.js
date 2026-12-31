/* Echte Buchrücken: Regal fotografieren, Ecken setzen, gerade ziehen, an den Kanten schneiden */
let schnitt = null;
/* Abbildung vom Einheitsquadrat auf ein Viereck (Ecken: links oben, rechts oben, rechts unten, links unten) */
function abbildung([a, b, c, d]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dx3 = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], dy3 = a[1] - b[1] + c[1] - d[1];
  const n = dx1 * dy2 - dx2 * dy1 || 1e-9, g = (dx3 * dy2 - dx2 * dy3) / n, h = (dx1 * dy3 - dx3 * dy1) / n;
  const A = b[0] - a[0] + g * b[0], C = d[0] - a[0] + h * d[0], D = b[1] - a[1] + g * b[1], F = d[1] - a[1] + h * d[1];
  return (u, v) => { const w = g * u + h * v + 1; return [(A * u + C * v + a[0]) / w, (D * u + F * v + a[1]) / w]; };
}
function geradeziehen(quelle, ecken, hoch = 480) {
  const q = ecken.map(([x, y]) => [x * quelle.width, y * quelle.height]), l = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const breit = Math.max(20, Math.min(7000, Math.round(hoch * (l(q[0], q[1]) + l(q[3], q[2])) / (l(q[0], q[3]) + l(q[1], q[2])))));
  const s = quelle.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, quelle.width, quelle.height), z = document.createElement('canvas'); z.width = breit; z.height = hoch;
  const x = z.getContext('2d', { willReadFrequently: true }), o = x.createImageData(breit, hoch), f = abbildung(q), W = s.width, H = s.height, S4 = s.data, O = o.data;
  for (let j = 0, p = 0; j < hoch; j++) for (let i = 0; i < breit; i++, p += 4) {
    const [X, Y] = f((i + .5) / breit, (j + .5) / hoch), x0 = Math.max(0, Math.min(W - 2, X - .5 | 0)), y0 = Math.max(0, Math.min(H - 2, Y - .5 | 0)), fx = Math.max(0, Math.min(1, X - .5 - x0)), fy = Math.max(0, Math.min(1, Y - .5 - y0)), k = (y0 * W + x0) * 4, m = k + W * 4;
    for (let c = 0; c < 3; c++) O[p + c] = (S4[k + c] * (1 - fx) + S4[k + 4 + c] * fx) * (1 - fy) + (S4[m + c] * (1 - fx) + S4[m + 4 + c] * fx) * fy;
    O[p + 3] = 255;
  }
  x.putImageData(o, 0, 0); return z;
}
/* Gleichmäßig teilen, dann jede Linie an die stärkste senkrechte Kante in ihrer Nähe rücken */
function linienFinden(c, n) {
  const W = c.width, H = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, e = new Float32Array(W);
  for (let y = 6; y < H - 6; y += 5) for (let x = 2; x < W - 2; x++) { const a = (y * W + x - 2) * 4, b = (y * W + x + 2) * 4; e[x] += Math.min(120, Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2])); }
  const g = W / n, r = g * .3, t = [0];
  for (let i = 1; i < n; i++) { let best = i * g, wert = -1; for (let x = Math.max(2, Math.ceil(i * g - r)); x <= Math.min(W - 3, i * g + r); x++) { const w = (e[x - 1] + e[x] * 2 + e[x + 1]) * (1 - .55 * Math.abs(x - i * g) / r); if (w > wert) { wert = w; best = x; } } t.push(best / W); }
  return [...t, 1];
}
function rueckenFoto(liste, zurueck) {
  datei('image/*', async f => {
    try { const m = await createImageBitmap(f), k = Math.min(1, 3200 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.round(m.width * k); c.height = Math.round(m.height * k); c.getContext('2d', { willReadFrequently: true }).drawImage(m, 0, 0, c.width, c.height);
      schnitt = { c, liste, zurueck, q: liste.length > 1 ? [[.06, .2], [.94, .2], [.94, .8], [.06, .8]] : [[.35, .1], [.65, .1], [.65, .9], [.35, .9]] }; sEcken(); } catch { toast('Das Bild lässt sich nicht lesen.'); }
  });
}
function ziehen(el, weiter, ende) {
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); const los = v => weiter(v); el.addEventListener('pointermove', los); const aus = () => { el.removeEventListener('pointermove', los); ende?.(); }; el.addEventListener('pointerup', aus, { once: true }); el.addEventListener('pointercancel', aus, { once: true }); });
}
function sEcken() {
  const { c, q, liste } = schnitt; blatt('Ecken setzen', `<p>Zieh die vier Punkte genau auf die Ecken ${liste.length > 1 ? 'der Buchreihe, von Band ' + liste[0].band + ' links bis Band ' + liste.at(-1).band + ' rechts' : 'des Buchrückens'}. Schief fotografiert macht nichts.</p>
  <div class="ecken" id="ecken"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path/></svg>${['links oben', 'rechts oben', 'rechts unten', 'links unten'].map((n, i) => `<button class="griff" data-n="${i}" aria-label="Ecke ${n}"></button>`).join('')}<canvas id="lupe" width="220" height="220" hidden></canvas></div>
  <div class="knoepfe"><button class="knopf" data-a="rneu">Anderes Foto</button><button class="knopf haupt" data-a="rweiter">Weiter</button></div>`);
  const w = $('#ecken'), v = document.createElement('canvas'), k = Math.min(1, 1400 / Math.max(c.width, c.height)); v.width = c.width * k; v.height = c.height * k; v.getContext('2d').drawImage(c, 0, 0, v.width, v.height); w.prepend(v);
  const lu = $('#lupe'), lx = lu.getContext('2d'), mal = () => { w.querySelector('path').setAttribute('d', 'M' + q.map(p => p[0] * 100 + ' ' + p[1] * 100).join('L') + 'z'); w.querySelectorAll('.griff').forEach((g, i) => { g.style.left = q[i][0] * 100 + '%'; g.style.top = q[i][1] * 100 + '%'; }); }; mal();
  w.querySelectorAll('.griff').forEach((g, i) => ziehen(g, e => {
    const r = v.getBoundingClientRect(), kl = z => Math.max(0, Math.min(1, z)); q[i] = [kl((e.clientX - r.left) / r.width), kl((e.clientY - r.top) / r.height)]; mal();
    const s = Math.min(c.width, c.height) * .09, X = q[i][0] * c.width, Y = q[i][1] * c.height; lu.hidden = false; lu.style.left = q[i][0] < .5 ? 'auto' : '6px'; lu.style.right = q[i][0] < .5 ? '6px' : 'auto'; lu.style.top = q[i][1] < .5 ? 'auto' : '6px'; lu.style.bottom = q[i][1] < .5 ? '6px' : 'auto';
    lx.fillStyle = '#000'; lx.fillRect(0, 0, 220, 220); lx.drawImage(c, X - s, Y - s, 2 * s, 2 * s, 0, 0, 220, 220); lx.strokeStyle = '#ffd34d'; lx.lineWidth = 2; lx.beginPath(); lx.moveTo(110, 70); lx.lineTo(110, 150); lx.moveTo(70, 110); lx.lineTo(150, 110); lx.stroke();
  }, () => { lu.hidden = true; }));
}
function sLinien() {
  const s = schnitt, n = s.liste.length; s.g = geradeziehen(s.c, s.q); s.t = linienFinden(s.g, n);
  blatt(n > 1 ? 'Kanten prüfen' : 'Passt das so?', `<p>${n > 1 ? 'Jede Linie soll genau zwischen zwei Büchern liegen. Zieh sie unten am Punkt zurecht, wenn eine danebenliegt. Wisch das Bild, um alle zu sehen.' : 'So steht der Buchrücken gleich im Regal.'}</p>
  <div class="streifen" id="streifen"><div style="width:${n > 1 ? Math.max(260 * s.g.width / s.g.height, n * 46) : 260 * s.g.width / s.g.height}px">${s.liste.map((b, i) => n > 1 ? `<b data-i="${i}">${b.band || i + 1}</b>` : '').join('')}${s.t.slice(1, -1).map((x, i) => `<button class="linie" data-i="${i + 1}" aria-label="Kante zwischen Band ${s.liste[i].band} und ${s.liste[i + 1].band}"></button>`).join('')}</div></div>
  <div class="knoepfe"><button class="knopf" data-a="rzurueck">Zurück zu den Ecken</button><button class="knopf haupt" data-a="rfertig">${n > 1 ? n + ' Buchrücken übernehmen' : 'Übernehmen'}</button></div>`);
  const w = $('#streifen > div'); s.g.className = 'gerade'; w.prepend(s.g);
  const mal = () => { w.querySelectorAll('.linie').forEach(l => { l.style.left = s.t[l.dataset.i] * 100 + '%'; }); w.querySelectorAll('b').forEach(b => { b.style.left = (s.t[+b.dataset.i] + s.t[+b.dataset.i + 1]) * 50 + '%'; }); }; mal();
  w.querySelectorAll('.linie').forEach(l => ziehen(l, e => { const r = w.getBoundingClientRect(), i = +l.dataset.i, a = 6 / r.width; s.t[i] = Math.max(s.t[i - 1] + a, Math.min(s.t[i + 1] - a, (e.clientX - r.left) / r.width)); mal(); }));
}
async function rueckenFertig() {
  const s = schnitt; if (!s) return; schnitt = null; const neu = [];
  for (let i = 0; i < s.liste.length; i++) {
    const a = Math.round(s.t[i] * s.g.width), b = Math.max(a + 4, Math.round(s.t[i + 1] * s.g.width)), c = document.createElement('canvas'); c.width = b - a; c.height = s.g.height; c.getContext('2d').drawImage(s.g, a, 0, b - a, s.g.height, 0, 0, b - a, s.g.height);
    neu.push([s.liste[i], await new Promise(ok => c.toBlob(ok, 'image/webp', .86)), (b - a) / s.g.height]);
  }
  await schreib(t => neu.forEach(([b, bl, v]) => { b.ruecken = Math.round(v * 1e4) / 1e4; t('bild').put(bl, b.id + ':r'); t('buch').put(b, b.id); }));
  neu.forEach(([b]) => { const u = bilder.get(b.id + ':r'); if (u) URL.revokeObjectURL(u); bilder.delete(b.id + ':r'); });
  toast(neu.length === 1 ? 'Echter Buchrücken steht im Regal' : neu.length + ' echte Buchrücken stehen im Regal'); zu();
}
function bRueckenReihe(r) {
  const da = vonReihe(r.id), ohne = da.filter(b => !b.ruecken), a = (ohne[0] || da[0]).band; let z = da.findIndex(b => b.band === a), e = da[Math.min(da.length - 1, z + 19)].band;
  blatt('Echte Buchrücken', `<p>Fotografier deine Bände im Regal gerade von vorn, bei gutem Licht und so nah wie möglich. Die App schneidet die Buchrücken aus. Am besten klappt es mit bis zu 20 Bänden pro Foto.</p>
  <div class="zwei"><label>Ganz links steht Band<input id="rvon" inputmode="numeric" autocomplete="off" value="${a}"></label><label>Ganz rechts steht Band<input id="rbisb" inputmode="numeric" autocomplete="off" value="${e}"></label></div><p class="klein leise" id="ranz" style="margin-top:8px"></p>
  <button class="knopf haupt voll" style="margin-top:14px" data-a="rfoto" data-r="${r.id}">Foto machen oder auswählen</button>
  <p class="klein leise" style="margin-top:12px">${da.length - ohne.length} von ${da.length} Bänden haben schon ihren echten Rücken. Die Fotos bleiben auf deinem Handy.</p>`);
  const zeigAnz = () => { const l = rueckenListe(r); $('#ranz').textContent = l.length ? 'Auf dem Foto müssen genau ' + l.length + ' Bücher sein, Lücken zählen nicht mit.' : 'In dem Bereich hast du keinen Band.'; }; zeigAnz(); ['#rvon', '#rbisb'].forEach(x => $(x).addEventListener('input', zeigAnz));
}
const rueckenListe = r => { const v = parseInt($('#rvon').value, 10) || 0, b = parseInt($('#rbisb').value, 10) || 0; return vonReihe(r.id).filter(x => x.band >= v && x.band <= b); };
Object.assign(A, {
  ruecken: e => bRueckenReihe(R.get(e.dataset.r)), rfoto: e => { const r = R.get(e.dataset.r), l = rueckenListe(r); if (!l.length) return toast('In dem Bereich hast du keinen Band.'); if (l.length > 40) return toast('Höchstens 40 Bände pro Foto, sonst wird es unscharf.'); rueckenFoto(l); },
  rueckeneins: e => rueckenFoto([B.get(e.dataset.id)]), rneu: () => rueckenFoto(schnitt.liste), rweiter: sLinien, rzurueck: sEcken, rfertig: e => { e.disabled = true; rueckenFertig(); },
  rueckenweg: async e => { const b = B.get(e.dataset.id); delete b.ruecken; bilder.delete(b.id + ':r'); await schreib(s => { s('bild').delete(b.id + ':r'); s('buch').put(b, b.id); }); toast('Wieder der gezeichnete Rücken'); bBuch(b); }
});
