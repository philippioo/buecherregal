/* Zufallsgriff: Handy schütteln, das untere Tier antippen oder „Zufallsbuch“ drücken, und es zieht ein ungelesenes Buch aus dem Regal. */
function griffAuswahl() {
  const frei = mein().filter(b => b.status === 'neu' && !b.leih), reihen = [], luecke = [];
  for (const rid of new Set(frei.filter(b => b.rid).map(b => b.rid))) {
    const alle = vonReihe(rid); if (alle.some(b => b.status === 'lese')) continue; // da liest du schon
    const b = alle.find(b => b.status === 'neu' && !b.leih); if (alle.some(x => x.band < b.band && x.status !== 'gelesen')) continue; // der Band davor ist verliehen
    (b.band === 1 || alle.some(x => x.band === b.band - 1) ? reihen : luecke).push(b);
  }
  const gut = [...frei.filter(b => !b.rid), ...reihen]; return gut.length ? gut : luecke; // jede Reihe zählt einmal, immer mit dem nächsten Band
}
let griffAlt = '';
function griff() {
  const a = griffAuswahl(); if (!a.length) return toast(mein().length ? 'Hier ist nichts Ungelesenes frei. Zeit für Nachschub.' : 'Dein Regal ist noch leer.');
  const w = a.length > 1 ? a.filter(b => b.id !== griffAlt) : a, b = w[Math.floor(Math.random() * w.length)]; griffAlt = b.id;
  const rest = mein().filter(x => x.id !== b.id).sort(() => Math.random() - .5).slice(0, 8), t = tier('unten') || tier('oben'), wer = tierName('unten') || tierName('oben'), spine = x => ruecken(x).replace('<button', '<span').replace('</button>', '</span>').replace(/ data-a="buch"| aria-label="[^"]*"/g, '');
  const halb = Math.min(4, Math.ceil(rest.length / 2));
  blatt(wer ? wer + (t && a.length > 1 ? ' sucht aus' : ' hat noch eins') : 'Dein nächstes Buch', `<div class="griff" aria-hidden="true"><div class="griffreihe">${rest.slice(0, halb).map(spine).join('')}<span class="gezogen">${spine(b)}</span>${rest.slice(halb).map(spine).join('')}</div>${t ? `<span class="grifftier">${t}</span>` : ''}</div><div class="griffbrett"></div>
  <div class="fund"><div class="buch"><div>${bild(b)}</div><div><h3>${h(name(b))}</h3>${b.rid && b.titel && schluessel(b.titel) !== schluessel(R.get(b.rid).name) ? `<p style="margin-top:4px">${h(b.titel)}</p>` : ''}<p class="leise" style="margin-top:6px">${[b.autor, b.seiten && b.seiten + ' Seiten', genre(b)].filter(Boolean).map(h).join('<br>')}</p>${b.ort ? `<p style="margin-top:6px">Steht: ${h(b.ort)}</p>` : ''}</div></div>
  <div class="knoepfe"><button class="knopf haupt" data-a="setz" data-id="${b.id}" data-f="status" data-v="lese">Das lese ich</button>${a.length > 1 ? '<button class="knopf" data-a="griff">Noch mal ziehen</button>' : ''}</div><p class="klein leise" style="margin-top:12px">${a.length > 1 ? 'Schütteln geht auch. Bei Reihen kommt immer der nächste ungelesene Band.' : 'Mehr Auswahl gibt es gerade nicht.'}</p></div>`);
  navigator.vibrate?.([30, 60, 30, 500, 80]);
}
/* Schütteln: vier kräftige Ausschläge in anderthalb Sekunden, damit Gehen nicht reicht */
let stoesse = [], griffPause = 0;
function wackel(e) {
  const g = e.accelerationIncludingGravity; if (!g || document.hidden) return; const n = Math.hypot(g.x || 0, g.y || 0, g.z || 0), jetzt = Date.now();
  if (n < 23 || jetzt < griffPause || jetzt - (stoesse.at(-1) || 0) < 90) return;
  stoesse = [...stoesse.filter(t => jetzt - t < 1500), jetzt]; if (stoesse.length < 4) return;
  stoesse = []; griffPause = jetzt + 2500; if ($('#scan').open || $('#fest').open || $('#blatt').open && !$('.griff') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
  griff();
}
addEventListener('devicemotion', wackel);
A.griff = () => { globalThis.DeviceMotionEvent?.requestPermission?.().catch(() => {}); griffPause = Date.now() + 1500; griff(); };
