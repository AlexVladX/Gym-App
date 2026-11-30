// Partea 3: mesele din poze salvate la Rețete — salvarea automată după scanare (cu întrebarea pentru dubluri), cardurile din
// Rețete → „Din poze”, refacerea (editorul comun, fără AI), gestionarea (redenumire, editare, permanent, altă poză, ștergere,
// „Transformă în rețetă”), expirarea la pornire și importul unic. Logica pură: mese-din-poze.js; stocarea: db.js.

let meseDinPozeCache = [];
const urluriMesePoza = new Map(); // id → URL `blob:` al pozei (eliberat la reîncărcare)
const OPTIUNI_MESE_DIN_POZE = [
  { id: 'cuPoza', nume: 'Păstrează-le, cu poza' },
  { id: 'faraPoza', nume: 'Păstrează-le fără poză' },
  { id: 'nu', nume: 'Nu le salva' },
];

function idMasaPozaNou() { return `mp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`; }
function masaPozaDupaId(id) { return meseDinPozeCache.find(m => m.id === id) || null; }
function urlPozaMasa(m) {
  if (!m || !(m.poza instanceof Blob)) return null;
  if (!urluriMesePoza.has(m.id)) urluriMesePoza.set(m.id, URL.createObjectURL(m.poza));
  return urluriMesePoza.get(m.id);
}

// Citește mesele din poze. La pornire: importul unic din istoricul scanărilor, apoi expirarea (→ „Șterse recent”).
async function reincarcaMeseDinPoze({ pornire = false } = {}) {
  if (pornire) {
    try {
      const n = await importaMeseDinPozeV13((scanari, mese) => planImportMeseDinPoze(scanari, mese, { idNou: idMasaPozaNou }));
      if (n) notifica(`${plural(n, 'masă scanată a fost salvată', 'mese scanate au fost salvate')} la Rețete → „Din poze”, ca să le poți reface.`, 'info', 7000);
    } catch (err) { console.warn('Importul meselor din poze', err); }
  }
  let mese = [];
  try { mese = await toateMeseleDinPoze(); } catch (err) { console.warn(err); }
  if (pornire) {
    const expirate = meseDeExpirat(mese);
    for (const m of expirate) {
      try { await stergeMasaDinPoza(m.id, `${m.nume} (expirată după 6 luni nefolosită)`); } catch (err) { console.warn(err); }
    }
    if (expirate.length) {
      mese = mese.filter(m => !expirate.includes(m));
      notifica(`${plural(expirate.length, 'masă din poză a expirat', 'mese din poze au expirat')} (6 luni nefolosite). Le găsești 30 de zile în „Șterse recent”.`, 'info', 7000);
    }
  }
  for (const u of urluriMesePoza.values()) URL.revokeObjectURL(u);
  urluriMesePoza.clear();
  meseDinPozeCache = sorteazaMesePoza(mese);
  return meseDinPozeCache;
}

async function scrieMasaDinPoza(m) {
  await salveazaMasaDinPoza(m);
  const k = meseDinPozeCache.findIndex(x => x.id === m.id);
  if (urluriMesePoza.has(m.id) && (k < 0 || meseDinPozeCache[k].poza !== m.poza)) { URL.revokeObjectURL(urluriMesePoza.get(m.id)); urluriMesePoza.delete(m.id); }
  meseDinPozeCache = sorteazaMesePoza(k < 0 ? [...meseDinPozeCache, m] : meseDinPozeCache.map(x => (x.id === m.id ? m : x)));
}

// Poza mesei: latura lungă ≤ 1024 px, JPEG 0,75 (bună pentru ecranul rețetei, ~100–200 KB).
async function pozaMasaDinBlob(blob) {
  const bmp = await createImageBitmap(blob);
  const f = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  const rez = await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('poza'))), 'image/jpeg', 0.75));
  return { blob: rez, latime: c.width, inaltime: c.height };
}

// ---------- 3.1 Salvarea automată după o scanare salvată în zi ----------
async function salveazaMasaDinPozaDupaScanare({ intrare, data, blob }) {
  const setare = setari.meseDinPoze || 'cuPoza';
  if (setare === 'nu') return;
  let poza = null;
  if (setare === 'cuPoza' && blob) { try { poza = await pozaMasaDinBlob(blob); } catch (err) { console.warn(err); } }
  if (!meseDinPozeCache.length) await reincarcaMeseDinPoze();
  const dup = gasesteDuplicatMasaPoza(meseDinPozeCache, { nume: intrare.nume, articole: intrare.scanare.articole });
  let m;
  const acum = Date.now();
  if (dup) {
    const alegere = await new Promise(rez => {
      const d = deschideDialog({
        titlu: 'Ai deja masa asta',
        text: `La Rețete → „Din poze” ai deja „${dup.nume}”, cu aceleași alimente (folosită ultima dată ${afiseazaData(dataDinMs(dup.folosit))}). O actualizez pe aceea cu scanarea de acum sau salvez una nouă?`,
        butoane: [
          buton({ text: 'Salvează una nouă', tip: 'fantoma', onclick: () => d.inchide(() => rez('noua')) }),
          buton({ text: 'Actualizeaz-o', tip: 'principal', onclick: () => d.inchide(() => rez('actualizeaza')) }),
        ],
        laAnulare: () => rez('leaga'),
      });
    });
    if (alegere === 'actualizeaza') {
      m = actualizeazaMasaPoza(dup, { nume: intrare.nume, masa: intrare.masa, articole: intrare.scanare.articole }, acum);
      if (poza) m = { ...m, poza: poza.blob, latime: poza.latime, inaltime: poza.inaltime };
    } else if (alegere === 'leaga') m = folositaMasaPoza(dup, acum);
  }
  if (!m) {
    m = masaPozaDinIntrare({ id: idMasaPozaNou(), intrare, poza: poza ? poza.blob : null, latime: poza ? poza.latime : null, inaltime: poza ? poza.inaltime : null, acum });
  }
  try {
    await scrieMasaDinPoza(m);
    // Masa din zi primește legătura (de acolo vine poza în „Ziua mea”, la toate copiile ei).
    const zi = await citesteZiNutritieSalvata(data);
    if (zi && zi.mese.some(x => x.id === intrare.id)) {
      const noua = { ...zi, mese: zi.mese.map(x => (x.id === intrare.id ? { ...x, idMasaPoza: m.id } : x)) };
      await salveazaZiNutritie(noua);
      if (typeof ziNutritie !== 'undefined' && ziNutritie.data === data) { ziNutritie = noua; if (ecranCurent === 'ecran-nutritie' && filaNutritie === 'zi') randeazaZiNutritie(); }
    }
  } catch (err) { console.error(err); notifica(mesajEroareSalvare(err, 'Masa nu a putut fi salvată la Rețete (în zi e salvată).'), 'eroare'); }
}
function dataDinMs(ms) { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

// ---------- 3.3 Cardurile (Rețete → „Din poze”, căutări) ----------
function imagineMasaPoza(m, clasa) {
  const u = urlPozaMasa(m);
  return u ? el('img', { class: `${clasa} masa-poza-img`, src: u, alt: '', loading: 'lazy' })
    : el('img', { class: `${clasa} imagine-rezerva`, alt: '', src: urlImagineRezerva(numeMasa(m.masa)) });
}
function cardMasaPoza(m, onclick = () => deschideMasaDinPoza(m.id)) {
  const s = stareMasaPoza(m);
  return el('article', { class: 'card-reteta card-masa-poza' }, [
    el('button', { class: 'card-reteta-principal', type: 'button', onclick,
      'aria-label': `${m.nume}, masă din poză. ${numeMasa(m.masa)}, ${Math.round(m.total.kcal)} kcal, ${s.text}. Deschide` }, [
      el('div', { class: 'card-reteta-imagine' }, [imagineMasaPoza(m, 'reteta-imagine')]),
      el('div', { class: 'card-reteta-text' }, [
        el('strong', { text: m.nume }),
        el('span', { class: 'card-reteta-kcal' }, [el('b', { text: String(Math.round(m.total.kcal)) }), ` kcal · P ${Math.round(m.total.proteine)} g`]),
        el('span', { class: 'nota' + (s.curand ? ' masa-poza-expira' : ''), text: s.permanent ? '📌 permanent' : s.text }),
        el('span', { class: 'eticheta-tip', text: 'Din poză' }),
      ]),
    ]),
  ]);
}
// Pentru fila Rețete: mesele din poze după filtrele de acolo (masă, căutare).
function meseDinPozeFiltrate({ masa = '', cautare = '' } = {}) {
  return meseDinPozeCache.filter(m => (!masa || m.masa === masa) && potrivesteMasaPoza(m, cautare));
}

// ---------- 3.4 / 3.5 Refacerea și gestionarea ----------
// tinta: { masa, data } (din „Adaugă la masă”); stare: ce aveai deschis când te întorci de la codul de bare.
async function deschideMasaDinPoza(id, { tinta = null, stare = null } = {}) {
  let m = masaPozaDupaId(id) || await citesteMasaDinPoza(id);
  if (!m) { notifica('Masa din poză nu mai există.', 'eroare'); return; }
  const acumOra = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const st = stare || { nume: m.nume, masa: (tinta && tinta.masa) || masaDupaOra(), data: (tinta && tinta.data) || dataLocala(), ora: acumOra(), editor: null };
  let d = null;
  if (!st.editor) {
    st.editor = creeazaEditorMasa({
      articole: m.articole.map(a => articolLucruDinSalvat(a, idArticolScanare())),
      cuPreparare: true, etichetaTotal: 'în total', ascunse: false, butonAdauga: null,
      adaugare: { laCodBare: () => deschideCodBare({
        laProdus: (al, grame) => { st.editor.adaugaLucru(articolLucruDinAliment(al, grame, idArticolScanare())); deschideMasaDinPoza(id, { stare: st }); },
        laRenuntare: () => deschideMasaDinPoza(id, { stare: st }),
      }) },
      derulare: () => d && d.caseta,
    });
  }
  const ed = st.editor;
  const s = stareMasaPoza(m);
  const u = urlPozaMasa(m);
  const nume = el('input', { type: 'text', maxlength: '80', value: st.nume, 'aria-label': 'Numele mesei' });
  nume.addEventListener('input', () => { st.nume = nume.value; });
  const chipuri = el('div', { class: 'scan-chips scan-mese', role: 'radiogroup', 'aria-label': 'Masa' });
  const deseneazaChipuri = () => chipuri.replaceChildren(...MESE_TOATE.map(x => el('button', {
    type: 'button', class: 'chip' + (st.masa === x.id ? ' activ' : ''), role: 'radio', 'aria-checked': String(st.masa === x.id),
    onclick: () => { st.masa = x.id; deseneazaChipuri(); },
  }, [el('span', { text: x.nume })])));
  deseneazaChipuri();
  const data = el('input', { type: 'date', value: st.data, max: mutaData(dataLocala(), 7), 'aria-label': 'Data' });
  data.addEventListener('change', () => { if (/^\d{4}-\d{2}-\d{2}$/.test(data.value)) { st.data = data.value; butoane(); } });
  const ora = el('input', { type: 'time', value: st.ora, 'aria-label': 'Ora' });
  ora.addEventListener('change', () => { st.ora = ora.value; });
  const permanent = el('input', { type: 'checkbox', class: 'comutator', checked: m.permanent ? '' : null, 'aria-label': 'Păstrează permanent' });
  const textPastrare = el('span', { class: 'nota nota-mica', text: m.permanent ? 'Nu expiră.' : `Expiră la 6 luni de la ultima folosire (${s.text}).` });
  permanent.addEventListener('change', async () => {
    m = permanentMasaPoza(m, permanent.checked);
    await scrieMasaDinPoza(m);
    textPastrare.textContent = m.permanent ? 'Nu expiră.' : `Expiră la 6 luni de la ultima folosire (${stareMasaPoza(m).text}).`;
    reimprospateazaListeMeseDinPoze();
  });
  const fisierPoza = el('input', { type: 'file', accept: 'image/*', class: 'ascuns-vizual', tabindex: '-1', 'aria-hidden': 'true' });
  fisierPoza.addEventListener('change', async () => {
    const f = fisierPoza.files && fisierPoza.files[0];
    fisierPoza.value = '';
    if (!f) return;
    try {
      const p = await pozaMasaDinBlob(f);
      m = { ...m, poza: p.blob, latime: p.latime, inaltime: p.inaltime, modificat: Date.now() };
      await scrieMasaDinPoza(m);
    } catch (err) { console.error(err); notifica('Poza nu a putut fi folosită.', 'eroare'); return; }
    notifica('Poza mesei a fost schimbată.', 'succes');
    reimprospateazaListeMeseDinPoze();
    d.inchide(() => deschideMasaDinPoza(id, { stare: st }));
  });
  const eroare = el('p', { class: 'scan-eroare-mica', role: 'alert' });
  d = deschideDialog({
    titlu: 'Masă din poză',
    continut: el('div', { class: 'scan-zona' }, [
      u ? el('button', { type: 'button', class: 'intrare-poza-btn', 'aria-label': 'Arată poza pe tot ecranul', onclick: () => arataPozaPeEcran(u, m.nume) }, [el('img', { class: 'intrare-poza', src: u, alt: `Poza mesei ${m.nume}` })])
        : el('p', { class: 'nota nota-mica intrare-fara-poza', text: 'Masa nu are poză.' }),
      s.curand && !m.permanent ? el('div', { class: 'scan-atentie masa-poza-expira-bloc', role: 'note' }, [
        el('p', { text: `Masa ${s.text}. Dacă o refaci, termenul repornește; o poți și păstra.` }),
        buton({ text: 'Păstrează', icon: 'bifa', tip: 'secundar', mic: true, onclick: async () => { m = folositaMasaPoza(m); m = { ...m, nrFolosiri: m.nrFolosiri - 1 }; await scrieMasaDinPoza(m); notifica('Termenul a repornit: încă 6 luni.', 'succes'); reimprospateazaListeMeseDinPoze(); d.inchide(() => deschideMasaDinPoza(id, { stare: st })); } }),
      ]) : null,
      el('p', { class: 'nota', text: `${m.nrFolosiri === 1 ? 'Folosită o dată' : `Folosită de ${m.nrFolosiri} ori`}, ultima dată ${afiseazaData(dataDinMs(m.folosit))}. Ajustează cantitățile sau adaugă un aliment, apoi adaug-o în zi — fără o poză nouă.` }),
      el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Numele mesei' }), nume]),
      el('div', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Masa' }), chipuri]),
      el('div', { class: 'scan-data-ora' }, [
        el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Data' }), data]),
        el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Ora' }), ora]),
      ]),
      ed.element,
      eroare,
      el('div', { class: 'masa-poza-gestionare' }, [
        el('p', { class: 'sectiune-eticheta', text: 'Masa salvată' }),
        el('label', { class: 'rand aliniat masa-poza-permanent' }, [el('span', { class: 'masa-poza-permanent-text' }, [el('strong', { text: 'Păstrează permanent' }), textPastrare]), permanent]),
        el('div', { class: 'editor-adauga-butoane' }, [
          buton({ text: 'Salvează doar masa', icon: 'bifa', tip: 'secundar', mic: true, onclick: () => salveazaDoarMasaPoza(m, st, d, eroare) }),
          buton({ text: u ? 'Altă poză' : 'Adaugă o poză', icon: 'camera', tip: 'fantoma', mic: true, onclick: () => fisierPoza.click() }),
          buton({ text: 'Transformă în rețetă', icon: 'carte', tip: 'fantoma', mic: true, onclick: () => transformaInReteta(m, d) }),
          buton({ text: 'Șterge', icon: 'cos', tip: 'fantoma', mic: true, onclick: () => d.inchide(() => stergeMasaPozaUI(m)) }),
        ]),
        fisierPoza,
      ]),
    ]),
    butoane: [],
  });
  d.caseta.classList.add('dialog-scanare', 'dialog-masa-poza');
  function butoane() {
    d.caseta.querySelector('.dialog-butoane').replaceChildren(
      buton({ text: 'Închide', tip: 'fantoma', onclick: () => d.inchide() }),
      buton({ text: st.data === dataLocala() ? 'Adaugă în zi' : `Adaugă în ${afiseazaData(st.data)}`, icon: 'bifa', tip: 'principal', onclick: () => refaMasaPoza(m, st, d, eroare) }),
    );
  }
  butoane();
  ed.deseneaza();
}

function articoleSchimbate(m, st, articole) {
  return st.nume.trim() !== m.nume || JSON.stringify(articole) !== JSON.stringify(m.articole);
}

// „Adaugă în zi”: masa din zi (cu legătura), apoi întrebarea „Da, așa o fac de acum” / „Doar azi” (implicit: doar azi).
async function refaMasaPoza(m, st, d, eroare) {
  if (!st.editor.verifica()) return;
  let intrare, articole;
  try {
    articole = articoleSalvateDinLucru(st.editor.articole);
    if (articole.some(x => !x)) throw new Error('Unele alimente nu au valori complete.');
    intrare = intrareDinMasaPoza({ m, id: idNutritieNou(), masa: st.masa, nume: st.nume, articole, ora: st.ora });
  } catch (err) { eroare.textContent = err.message; eroare.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  try {
    const zi = (await citesteZiNutritieSalvata(st.data)) || { data: st.data, mese: [] };
    const noua = { ...zi, data: st.data, mese: [...zi.mese, intrare] };
    await salveazaZiNutritie(noua);
    if (typeof ziNutritie !== 'undefined' && ziNutritie.data === st.data) ziNutritie = noua;
  } catch (err) { console.error(err); eroare.textContent = mesajEroareSalvare(err, 'Masa nu a putut fi adăugată.'); return; }
  d.inchide();
  const schimbat = articoleSchimbate(m, st, articole);
  let noua = folositaMasaPoza(m);
  if (schimbat) {
    const pastreaza = await new Promise(rez => {
      const dd = deschideDialog({
        titlu: 'Salvezi și în masa din poză?',
        text: `Ai schimbat masa față de „${m.nume}”. Data viitoare o pornesc de la varianta de acum?`,
        butoane: [
          buton({ text: 'Doar azi', tip: 'principal', onclick: () => dd.inchide(() => rez(false)) }),
          buton({ text: 'Da, așa o fac de acum', tip: 'secundar', onclick: () => dd.inchide(() => rez(true)) }),
        ],
        laAnulare: () => rez(false),
      });
    });
    if (pastreaza) noua = actualizeazaMasaPoza(noua, { nume: st.nume, articole }, Date.now(), { folosita: false });
  }
  try { await scrieMasaDinPoza(noua); } catch (err) { console.warn(err); }
  notifica(`${intrare.nume}: ${Math.round(intrare.valoriPortie.kcal)} kcal adăugate la ${numeMasa(intrare.masa).toLowerCase()}${st.data === dataLocala() ? '' : `, ${afiseazaData(st.data)}`}. Masa din poză se păstrează încă 6 luni.`, 'succes', 6000, {
    text: 'Vezi ziua', onclick: () => { dataZiNutritie = st.data; arataEcran('ecran-nutritie'); arataFilaNutritie('zi'); },
  });
  reimprospateazaListeMeseDinPoze();
  if (typeof dupaAdaugareRapida === 'function') dupaAdaugareRapida();
}

// Editare fără adăugare în zi (nume, alimente, cantități).
async function salveazaDoarMasaPoza(m, st, d, eroare) {
  if (!st.editor.verifica()) return;
  let noua;
  try {
    const articole = articoleSalvateDinLucru(st.editor.articole);
    if (articole.some(x => !x)) throw new Error('Unele alimente nu au valori complete.');
    noua = actualizeazaMasaPoza(m, { nume: st.nume, articole }, Date.now(), { folosita: false });
    await scrieMasaDinPoza(noua);
  } catch (err) { eroare.textContent = mesajEroareSalvare(err, err.message); return; }
  d.inchide();
  notifica(`„${noua.nume}” salvată.`, 'succes');
  reimprospateazaListeMeseDinPoze();
}

async function stergeMasaPozaUI(m) {
  let idCos;
  try { idCos = await stergeMasaDinPoza(m.id, m.nume); } catch (err) { notifica(mesajEroareSalvare(err, 'Masa nu a putut fi ștearsă.'), 'eroare'); return; }
  await reincarcaMeseDinPoze();
  reimprospateazaListeMeseDinPoze();
  notificaStergere(`„${m.nume}” e în „Șterse recent” (30 de zile). Mesele deja notate în zile rămân.`, idCos, async () => { await reincarcaMeseDinPoze(); reimprospateazaListeMeseDinPoze(); });
}

// „Transformă în rețetă”: arată întâi ce se întâmplă, apoi creează rețeta (cu poza mesei) și alimentele care lipsesc.
async function transformaInReteta(m, d) {
  let plan;
  try { plan = retetaDinMasaPoza({ m, idNou: idNutritieNou, idx: indexNutritie, retete: toateRetetele(), alimenteMele }); }
  catch (err) { notifica(err.message, 'eroare'); return; }
  const v = valoriPortie(plan.reteta, indexAlimente([...toateAlimentele(), ...plan.alimenteNoi]));
  const ok = await confirma({
    titlu: 'Transformi în rețetă?',
    text: `Se creează rețeta ta „${plan.reteta.nume}” (1 porție, ${plural(plan.reteta.ingrediente.length, 'ingredient', 'ingrediente')}, ${Math.round(v.kcal)} kcal)${m.poza ? ', cu poza mesei' : ''}.${plan.alimenteNoi.length ? ` Întâi se salvează în „Alimentele mele”: ${plan.alimenteNoi.map(a => a.nume).join(', ')}.` : ''} Masa din poză rămâne.`,
    ok: 'Creează rețeta',
  });
  if (!ok) return;
  try {
    for (const a of plan.alimenteNoi) await salveazaAlimentMeu(a);
    await salveazaRetetaMea(plan.reteta);
    if (m.poza instanceof Blob) await salveazaPozaReteta({ id: plan.reteta.id, imagine: m.poza, latime: m.latime, inaltime: m.inaltime, creat: Date.now() });
    await reincarcaNutritie();
  } catch (err) { console.error(err); notifica(mesajEroareSalvare(err, 'Rețeta nu a putut fi creată.'), 'eroare'); return; }
  d.inchide(() => arataReteta(plan.reteta.id));
  notifica(`Rețeta „${plan.reteta.nume}” e la Rețete → Ale mele. O poți completa (pași, timp, porții) din „Editează”.`, 'succes', 6000);
}

// Redesenează ce arată mesele din poze (Rețete, Ziua mea, Acasă).
function reimprospateazaListeMeseDinPoze() {
  if (typeof ecranCurent === 'undefined') return;
  if (ecranCurent === 'ecran-nutritie' && filaNutritie === 'retete' && typeof randeazaRetete === 'function') randeazaRetete();
  if (ecranCurent === 'ecran-nutritie' && filaNutritie === 'zi' && typeof randeazaZiNutritie === 'function') randeazaZiNutritie();
  if (ecranCurent === 'ecran-masa' && typeof randeazaAcasaMasa === 'function') randeazaAcasaMasa();
}

// O masă din poză refăcută din „Recente” / „Frecvente” sau copiată: termenul repornește.
async function marcheazaMasaPozaFolosita(id) {
  const m = masaPozaDupaId(id);
  if (!m) return;
  try { await scrieMasaDinPoza(folositaMasaPoza(m)); } catch (err) { console.warn(err); }
}

// Nota de pe Acasă (Nutriție): mesele care expiră săptămâna asta.
function notaExpirareMeseDinPoze() {
  const l = meseCareExpiraCurand(meseDinPozeCache);
  if (!l.length) return null;
  return el('button', { type: 'button', class: 'nota-discreta masa-poza-nota', onclick: () => { filtreRetete.dinPoze = true; arataEcran('ecran-nutritie'); arataFilaNutritie('retete'); } }, [
    iconita('istoric', 'iconita mica'),
    el('span', { text: l.length === 1 ? `„${l[0].nume}” (masă din poză) expiră săptămâna asta. Deschide-o ca s-o păstrezi.` : `${plural(l.length, 'masă din poză expiră', 'mese din poze expiră')} săptămâna asta. Vezi-le la Rețete.` }),
  ]);
}
