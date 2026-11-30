// Scanarea meselor — ecranele (etapa 1: poză → analiză → alimente și gramaje de verificat).
// Logica (validare, gramaje, mesaje de eroare, cache) e în scanare.js; serverul în supabase/functions/scanare.

const scanare = { ctrl: null, fisier: null, imagine: null, url: null, rezultat: null, editor: null, nota: '', cerere: null, inCurs: false };
// Lista de alimente stă în editor (editor-masa.js); `scanare.articole` o citește de acolo (folosită și de testele din browser).
Object.defineProperty(scanare, 'articole', { get() { return scanare.editor ? scanare.editor.articole : []; }, enumerable: false });

// tinta (opțional): { masa, data } când pornești din „Ziua mea” pentru o masă anume.
function deschideScanare(tinta = null) {
  inchideResurseScanare();
  Object.assign(scanare, { faraPoza: false, fisier: null, imagine: null, rezultat: null, editor: null, nota: '', cerere: null, inCurs: false, tinta: tinta && typeof tinta === 'object' && !(tinta instanceof Event) ? tinta : null, salvare: null });
  const zona = el('div', { class: 'scan-zona' });
  scanare.ctrl = deschideDialog({
    titlu: 'Fotografiază masa', continut: zona, butoane: [],
    laAnulare: () => { if (scanare.cerere) scanare.cerere.abort(); inchideResurseScanare(); },
  });
  scanare.ctrl.caseta.classList.add('dialog-scanare');
  pasAlegereScanare();
}

// „Adaugă un aliment”: același ecran de verificare, fără poză și fără AI — cauți alimentul, alegi cantitatea, salvezi.
function deschideAdaugareAlimente(tinta = null) {
  if (scanare.ctrl && dialogDeschis === scanare.ctrl) scanare.ctrl.inchide();
  inchideResurseScanare();
  Object.assign(scanare, { fisier: null, imagine: null, nota: '', cerere: null, inCurs: false,
    tinta: tinta && typeof tinta === 'object' && !(tinta instanceof Event) ? tinta : null, salvare: null, faraPoza: true, tokeni: null,
    rezultat: { esteMancare: true, portieIndividuala: true, calitate: 'buna', observatii: '', eliminate: 0, articole: [], utilizare: null } });
  scanare.editor = creeazaEditorScanare();
  const zona = el('div', { class: 'scan-zona' });
  scanare.ctrl = deschideDialog({ titlu: 'Adaugă alimente', continut: zona, butoane: [], laAnulare: () => inchideResurseScanare() });
  scanare.ctrl.caseta.classList.add('dialog-scanare');
  pasRevizuireScanare();
  const c = zona.querySelector('.scan-cauta-aliment input');
  if (c) setTimeout(() => c.focus(), 60);
}

function inchideResurseScanare() {
  if (scanare.url) URL.revokeObjectURL(scanare.url);
  scanare.url = null;
  for (const u of scanare.urluriRecente || []) URL.revokeObjectURL(u);
  scanare.urluriRecente = [];
}

// Pașii fluxului, sub titlu: Poză → Analiză → Verificare → Salvare.
const PASI_SCANARE = ['Poză', 'Analiză', 'Verificare', 'Salvare'];
function pasScanare(n) {
  if (!scanare.ctrl) return;
  if (scanare.faraPoza) { const b = scanare.ctrl.caseta.querySelector('.scan-pasi'); if (b) b.remove(); return; }
  let bara = scanare.ctrl.caseta.querySelector('.scan-pasi');
  if (!bara) { bara = el('ol', { class: 'scan-pasi', 'aria-label': 'Pașii scanării' }); scanare.ctrl.caseta.querySelector('h2').after(bara); }
  bara.replaceChildren(...PASI_SCANARE.map((t, k) => el('li', { class: k + 1 < n ? 'gata' : k + 1 === n ? 'activ' : '', 'aria-current': k + 1 === n ? 'step' : null, text: t })));
}

function zonaScanare() { return scanare.ctrl && scanare.ctrl.caseta.querySelector('.scan-zona'); }
// replaceChildren(null) ar scrie textul „null”; elementele opționale lipsă se sar.
function puneInZona(zona, ...copii) { if (zona) zona.replaceChildren(...copii.filter(Boolean)); }
function butoaneScanare(...b) { if (scanare.ctrl) scanare.ctrl.caseta.querySelector('.dialog-butoane').replaceChildren(...b.filter(Boolean)); }
function inchideScanare() { if (scanare.ctrl) scanare.ctrl.inchide(() => { if (scanare.cerere) scanare.cerere.abort(); inchideResurseScanare(); }); }

// Ecranul 1: cameră sau galerie.
function pasAlegereScanare(eroare = '') {
  pasScanare(1);
  const intrare = captura => {
    const i = el('input', { type: 'file', accept: 'image/*', class: 'ascuns-vizual', tabindex: '-1', 'aria-hidden': 'true' });
    if (captura) i.setAttribute('capture', 'environment');
    i.addEventListener('change', () => { const f = i.files && i.files[0]; i.value = ''; if (f) alegeFisierScanare(f); });
    return i;
  };
  const camera = intrare(true), galerie = intrare(false);
  const mare = (icon, titlu, detaliu, input) => el('button', { type: 'button', class: 'scan-alegere', onclick: () => input.click() }, [
    el('span', { class: 'scan-alegere-icon' }, [iconita(icon)]), el('strong', { text: titlu }), el('span', { class: 'nota', text: detaliu })]);
  puneInZona(zonaScanare(), 
    eroare ? el('p', { class: 'scan-eroare', role: 'alert', text: eroare }) : null,
    stareContScanare(),
    el('div', { class: 'scan-alegeri' }, [
      mare('camera', 'Fă o poză', 'cu camera telefonului', camera),
      mare('galerie', 'Din galerie', 'o poză pe care o ai deja', galerie),
    ]),
    buton({ text: 'Fără poză: caută alimentul (ex. un măr)', icon: 'cauta', tip: 'secundar', lat: true, onclick: () => deschideAdaugareAlimente(scanare.tinta) }),
    camera, galerie,
    el('ul', { class: 'scan-sfaturi nota' }, [
      el('li', { text: 'Fotografiază de sus, cu toată farfuria în cadru și lumină bună.' }),
      el('li', { text: 'Alimentele separate se recunosc mai bine decât cele amestecate.' }),
      el('li', { text: 'Gramajele vor fi estimate din poză; le poți corecta înainte de orice salvare.' }),
      el('li', { text: textConfidentialitate('scanare') }),
    ]),
  );
  butoaneScanare(buton({ text: 'Închide', tip: 'fantoma', onclick: inchideScanare }));
  if (typeof blocScanariRecente === 'function') {
    const zona = zonaScanare();
    blocScanariRecente().then(b => {
      if (!b) return;
      if (zonaScanare() !== zona || !zona.querySelector('.scan-alegeri') || zona.querySelector('.scan-recente')) { (b.urluri || []).forEach(u => URL.revokeObjectURL(u)); return; }
      zona.append(b);
      scanare.urluriRecente = b.urluri || [];
    });
  }
}

// Scanarea are nevoie de cont și de internet; spunem asta de la început, nu după ce alegi poza.
function stareContScanare() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return el('p', { class: 'scan-atentie', text: 'Nu ai internet acum. Poți alege poza, dar analiza merge doar cu internet.' });
  if (!sinc.utilizator) {
    return el('div', { class: 'scan-atentie' }, [
      el('p', { text: 'Scanarea folosește contul din cloud (pentru siguranța cheii AI și limita zilnică). Conectează-te din Setări → Cont.' }),
      buton({ text: 'Deschide Setări', tip: 'secundar', mic: true, onclick: () => { inchideScanare(); arataEcran('ecran-setari'); } }),
    ]);
  }
  return null;
}

async function alegeFisierScanare(f) {
  const problema = verificaFisierScanare(f);
  if (problema) return pasAlegereScanare(problema);
  puneInZona(zonaScanare(), el('div', { class: 'scan-progres' }, [el('span', { class: 'scan-rotita', 'aria-hidden': 'true' }), el('span', { text: 'Pregătesc poza…' })]));
  try {
    scanare.imagine = await pregatesteImagineScanare(f);
  } catch (err) {
    console.warn(err);
    return pasAlegereScanare('Poza nu a putut fi deschisă. Încearcă altă poză (JPEG sau PNG).');
  }
  scanare.fisier = f;
  inchideResurseScanare();
  scanare.url = URL.createObjectURL(scanare.imagine.blob);
  pasPrevizualizareScanare();
}

// Micșorare pe telefon (latura lungă max. 1024 px, JPEG) — trimitem cât trebuie pentru recunoaștere, nu poza originală.
async function pregatesteImagineScanare(f) {
  let sursa;
  try { sursa = await createImageBitmap(f, { imageOrientation: 'from-image' }); }
  catch (_) {
    sursa = await new Promise((ok, no) => {
      const img = new Image(); const u = URL.createObjectURL(f);
      img.onload = () => { URL.revokeObjectURL(u); ok(img); };
      img.onerror = () => { URL.revokeObjectURL(u); no(new Error('imagine')); };
      img.src = u;
    });
  }
  const { latime, inaltime } = dimensiuniMicsorare(sursa.width || sursa.naturalWidth, sursa.height || sursa.naturalHeight);
  const c = document.createElement('canvas');
  c.width = latime; c.height = inaltime;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, latime, inaltime);
  ctx.drawImage(sursa, 0, 0, latime, inaltime);
  if (sursa.close) sursa.close();
  const blobDin = q => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', q));
  let calitate = 0.82, blob = await blobDin(calitate);
  while (blob.size > MAX_OCTETI_SCANARE && calitate > 0.45) { calitate -= 0.12; blob = await blobDin(calitate); }
  if (blob.size > MAX_OCTETI_SCANARE) throw new Error('Poza e prea mare și după micșorare.');
  const amprenta = await amprentaScanare(blob);
  return { blob, latime, inaltime, amprenta };
}

async function amprentaScanare(blob) {
  try {
    const h = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (_) { return null; }
}

function base64Blob(blob) {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });
}

// Ecranul 2: poza aleasă, o notă opțională și „Analizează”.
function pasPrevizualizareScanare(eroare = null) {
  pasScanare(1);
  const nota = el('input', { type: 'text', maxlength: '200', value: scanare.nota, placeholder: 'ex.: gătit cu ulei de măsline, porție mare', 'aria-label': 'Detalii despre masă (opțional)' });
  nota.addEventListener('input', () => { scanare.nota = nota.value; });
  puneInZona(zonaScanare(), 
    eroare ? casetaEroareScanare(eroare) : null,
    el('img', { class: 'scan-poza', src: scanare.url, alt: 'Poza mesei aleasă pentru analiză' }),
    el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Detalii (opțional) — ajută la ce nu se vede' }), nota]),
    stareContScanare(),
  );
  butoaneScanare(
    buton({ text: 'Șterge poza', tip: 'fantoma', onclick: () => { inchideResurseScanare(); scanare.imagine = null; pasAlegereScanare(); } }),
    buton({ text: 'Altă poză', tip: 'secundar', onclick: () => pasAlegereScanare() }),
    buton({ text: 'Analizează', icon: 'cauta', tip: 'principal', onclick: analizeazaScanare }),
  );
}

function casetaEroareScanare(m) {
  return el('div', { class: `scan-eroare scan-eroare-${m.tip}`, role: 'alert' }, [el('strong', { text: m.titlu }), m.text ? el('p', { text: m.text }) : null]);
}

// Ecranul 3: analiza. Un singur apel o dată (butonul dispare), cu „Oprește”.
async function analizeazaScanare() {
  if (scanare.inCurs || !scanare.imagine) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return pasPrevizualizareScanare(mesajEroareScanare({ cod: 'offline' }));
  if (!sinc.utilizator || !sinc.adaptor || typeof sinc.adaptor.functie !== 'function') return pasPrevizualizareScanare(mesajEroareScanare({ cod: 'fara_cont' }));
  const amprenta = scanare.imagine.amprenta;
  const cheieCacheVerif = amprenta ? `p4:${amprenta}:${scanare.nota.trim()}` : null;
  const limitaMea = typeof limitaProprieAtinsa === 'function' ? limitaProprieAtinsa() : null;
  if (limitaMea && !(cheieCacheVerif && citesteCacheScanare(localStorage, cheieCacheVerif))) return pasPrevizualizareScanare(mesajEroareScanare(limitaMea));
  const cheieCache = amprenta ? `p4:${amprenta}:${scanare.nota.trim()}` : null;
  const dinCache = cheieCache ? citesteCacheScanare(localStorage, cheieCache) : null;
  if (dinCache) return arataRezultatScanare(dinCache, true);

  scanare.inCurs = true;
  pasScanare(2);
  const ctrl = new AbortController();
  scanare.cerere = ctrl;
  puneInZona(zonaScanare(), 
    el('div', { class: 'scan-analiza' }, [
      el('img', { class: 'scan-poza scan-poza-analiza', src: scanare.url, alt: '' }),
      el('div', { class: 'scan-progres', role: 'status' }, [el('span', { class: 'scan-rotita', 'aria-hidden': 'true' }), el('span', { text: 'Se analizează poza… de obicei durează câteva secunde.' })]),
    ]),
  );
  butoaneScanare(buton({ text: 'Oprește', tip: 'fantoma', onclick: () => ctrl.abort() }));
  try {
    const corp = { imagine: await base64Blob(scanare.imagine.blob), tip: 'image/jpeg', nota: scanare.nota.trim() };
    const raspuns = await sinc.adaptor.functie('scanare', corp, { semnal: ctrl.signal });
    if (ctrl.signal.aborted) throw Object.assign(new Error('oprit'), { cod: 'anulat' });
    if (cheieCache) scrieCacheScanare(localStorage, cheieCache, raspuns);
    if (typeof noteazaScanareReusita === 'function') noteazaScanareReusita(raspuns);
    scanare.tokeni = raspuns && raspuns.tokeni ? raspuns.tokeni : null;
    arataRezultatScanare(raspuns, false);
  } catch (err) {
    if (ctrl.signal.aborted) err = Object.assign(new Error('oprit'), { cod: 'anulat' });
    console.warn(err);
    const m = mesajEroareScanare(err);
    if (scanare.ctrl && dialogDeschis === scanare.ctrl) pasPrevizualizareScanare(m.tip === 'anulat' ? null : m);
  } finally {
    scanare.inCurs = false;
    scanare.cerere = null;
  }
}

function arataRezultatScanare(raspuns, dinCache) {
  if (!scanare.ctrl || dialogDeschis !== scanare.ctrl) return;
  try {
    scanare.rezultat = curataRezultatScanare(raspuns);
  } catch (err) {
    return pasPrevizualizareScanare(mesajEroareScanare({ cod: 'raspuns_invalid', message: err.message }));
  }
  scanare.rezultat.dinCache = dinCache;
  const ed = creeazaEditorScanare();
  ed.articole = scanare.rezultat.articole.map(a => ed.potrivesteLocal(initializeazaCantitateScanare(a)));
  scanare.editor = ed;
  pasRevizuireScanare();
  ed.cautaExtern(ed.articole.filter(a => a.stareCautare === 'cauta').map(a => a.id));
}

// Editorul de masă al scanării (editor-masa.js): aceleași unelte; aici doar ce ține de poză și de dialog.
function creeazaEditorScanare() {
  const faraPoza = Boolean(scanare.faraPoza);
  return creeazaEditorMasa({
    cuPreparare: !faraPoza,
    etichetaTotal: faraPoza ? 'în total' : 'în total (estimare)',
    cautareSus: faraPoza,
    indemnGol: 'Caută un aliment (ex. „măr”), alege-l, apoi scrie cantitatea. Poți adăuga mai multe în aceeași masă.',
    // Etapa 7, funcția 4: produsul ambalat, după codul de bare (masa și ziua alese rămân).
    laCodBare: faraPoza ? () => deschideCodBare(scanare.tinta) : null,
    ascunse: !faraPoza,
    butonAdauga: faraPoza ? null : 'Adaugă un aliment',
    dupaTotal: () => {
      const r = scanare.rezultat;
      return [
        !r.portieIndividuala ? el('div', { class: 'scan-atentie', role: 'note' }, [
          el('strong', { text: 'Poza arată un bufet sau o masă comună, nu porția ta.' }),
          el('p', { text: 'Gramajele de mai jos sunt pentru tot ce se vede. Pentru caloriile tale, fotografiază farfuria ta — sau schimbă cantitățile la cât ai mâncat.' }),
        ]) : null,
        r.calitate === 'slaba' ? el('p', { class: 'scan-atentie', text: 'Poza e neclară sau întunecată; verifică atent fiecare aliment.' }) : null,
        r.observatii ? el('p', { class: 'nota scan-observatii', text: r.observatii }) : null,
        r.eliminate ? el('p', { class: 'nota nota-mica', text: `${plural(r.eliminate, 'element', 'elemente')} din răspunsul AI nu au avut formatul corect și au fost ignorate.` }) : null,
      ].filter(Boolean);
    },
    laDesenare: laDesenareScanare,
    derulare: () => scanare.ctrl && scanare.ctrl.caseta,
  });
}
function articoleScanare() { return scanare.articole; }

// După fiecare desenare a listei: numărul de alimente din antet și butoanele de jos.
function laDesenareScanare() {
  const n = articoleScanare().length;
  const z = zonaScanare();
  const numar = z && z.querySelector('.scan-antet-numar');
  if (numar) numar.textContent = n ? plural(n, 'aliment', 'alimente') : 'Niciun aliment în listă';
  if (scanare.faraPoza) {
    butoaneScanare(
      n ? buton({ text: textButonSalvareScanare(), icon: 'bifa', tip: 'principal', lat: true, onclick: incearcaSalvareScanare }) : null,
      buton({ text: 'Închide', tip: 'fantoma', lat: true, onclick: inchideScanare }),
    );
  } else {
    butoaneScanare(
      buton({ text: textButonSalvareScanare(), icon: 'bifa', tip: 'principal', lat: true, onclick: incearcaSalvareScanare }),
      buton({ text: 'Altă poză', icon: 'camera', tip: 'fantoma', lat: true, onclick: () => pasAlegereScanare() }),
    );
  }
}

// Ecranul de revizuire: alimente, cantități, surse, valori și totalul mesei — totul se recalculează imediat.
function pasRevizuireScanare() {
  pasScanare(3);
  const r = scanare.rezultat;
  const zona = zonaScanare();
  if (!r.esteMancare || r.calitate === 'inutilizabila') {
    puneInZona(zona,
      el('img', { class: 'scan-poza scan-poza-mica', src: scanare.url, alt: 'Poza analizată' }),
      el('div', { class: 'scan-eroare scan-eroare-tehnic', role: 'alert' }, [
        el('strong', { text: r.esteMancare ? 'Poza nu poate fi folosită' : 'Nu am găsit mâncare în poză' }),
        el('p', { text: r.observatii || 'Încearcă o poză mai clară, de sus, cu lumină bună — sau adaugă alimentele de mână.' }),
      ]),
    );
    butoaneScanare(
      buton({ text: 'Adaugă de mână', tip: 'fantoma', onclick: () => { scanare.rezultat.esteMancare = true; scanare.rezultat.calitate = 'slaba'; pasRevizuireScanare(); scanare.editor.adaugaArticol(''); } }),
      buton({ text: 'Altă poză', tip: 'principal', onclick: () => pasAlegereScanare() }),
    );
    return;
  }
  const ed = scanare.editor;
  if (scanare.faraPoza) puneInZona(zona, ed.element);
  else {
    puneInZona(zona,
      el('div', { class: 'scan-antet' }, [
        el('img', { class: 'scan-poza scan-poza-mica', src: scanare.url, alt: 'Poza analizată' }),
        el('div', {}, [
          el('strong', { class: 'scan-antet-numar', text: '' }),
          el('p', { class: 'nota', text: 'Verifică numele, cantitățile și sursa valorilor. Gramajele sunt estimate din poză, nu cântărite.' }),
        ]),
      ]),
      ed.element,
      r.utilizare ? el('p', { class: 'nota nota-mica', text: `Scanări azi: ${r.utilizare.azi} din ${r.utilizare.limita}${r.dinCache ? ' (rezultat refolosit, fără o scanare nouă)' : ''}.` })
        : (r.dinCache ? el('p', { class: 'nota nota-mica', text: 'Rezultat refolosit pentru aceeași poză, fără o scanare nouă.' }) : null),
    );
  }
  ed.deseneaza();
}

function textButonSalvareScanare() {
  const data = (scanare.tinta && scanare.tinta.data) || dataLocala();
  return data === dataLocala() ? 'Adaugă la nutriția de azi' : `Adaugă în ${afiseazaData(data)}`;
}

function incearcaSalvareScanare() {
  if (scanare.editor.verifica()) pasConfirmareScanare();
}

// Ecranul 5: confirmarea — masa, numele, data și ora. Abia aici se salvează.
function pasConfirmareScanare() {
  pasScanare(4);
  const acum = new Date();
  const oraAcum = `${String(acum.getHours()).padStart(2, '0')}:${String(acum.getMinutes()).padStart(2, '0')}`;
  const t = scanare.tinta || {};
  const st = scanare.salvare || { masa: t.masa || masaImplicitaScanare(oraAcum), nume: numeImplicitScanare(articoleScanare()), data: t.data || dataLocala(), ora: oraAcum };
  scanare.salvare = st;
  const total = totalScanare(articoleScanare());
  const chipuri = el('div', { class: 'scan-chips scan-mese', role: 'radiogroup', 'aria-label': 'Masa' });
  const deseneazaChipuri = () => chipuri.replaceChildren(...MESE_TOATE.map(m => el('button', {
    type: 'button', class: 'chip' + (st.masa === m.id ? ' activ' : ''), role: 'radio', 'aria-checked': String(st.masa === m.id),
    onclick: () => { st.masa = m.id; deseneazaChipuri(); },
  }, [el('span', { text: m.nume })])));
  deseneazaChipuri();
  const nume = el('input', { type: 'text', maxlength: '80', value: st.nume, class: 'scan-confirmare-nume', 'aria-label': 'Numele mesei' });
  nume.addEventListener('input', () => { st.nume = nume.value; });
  const data = el('input', { type: 'date', value: st.data, max: mutaData(dataLocala(), 7), 'aria-label': 'Data' });
  data.addEventListener('change', () => { if (/^\d{4}-\d{2}-\d{2}$/.test(data.value)) { st.data = data.value; butoaneConfirmare(); } });
  const ora = el('input', { type: 'time', value: st.ora, 'aria-label': 'Ora' });
  ora.addEventListener('change', () => { st.ora = ora.value; });
  const fmt = x => String(x).replace('.', ',');
  puneInZona(zonaScanare(),
    el('div', { class: 'scan-antet' }, [
      scanare.url ? el('img', { class: 'scan-poza scan-poza-mica', src: scanare.url, alt: 'Poza mesei' }) : el('span', { class: 'scan-istoric-img scan-istoric-fara' }, [iconita('nutritie')]),
      el('div', {}, [
        el('strong', { text: `${total.valori.kcal} kcal` }),
        el('p', { class: 'nota', text: `P ${fmt(total.valori.proteine)} g · C ${fmt(total.valori.carbohidrati)} g · G ${fmt(total.valori.grasimi)} g · ${plural(articoleScanare().length, 'aliment', 'alimente')}` }),
      ]),
    ]),
    panouNutritional(total.valori, 'în total'),
    el('div', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Masa' }), chipuri]),
    el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Numele mesei' }), nume]),
    el('div', { class: 'scan-data-ora' }, [
      el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Data' }), data]),
      el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Ora' }), ora]),
    ]),
    el('ul', { class: 'scan-rezumat nota nota-mica' }, articoleScanare().map(a => {
      const v = valoriArticolScanare(a);
      return el('li', {}, [el('span', { text: `${a.nume} · ${fmt(a.cantitate)} ${a.unitate === 'g' ? 'g' : (unitatiArticolScanare(a).find(u => u.id === a.unitate) || {}).nume || ''}`.trim() }), el('b', { text: `${Math.round(v.kcal)} kcal` })]);
    })),
    el('p', { class: 'nota nota-mica', text: 'Se salvează ca „Mâncată”, cu valorile de acum ale fiecărui aliment. Dacă un aliment din bibliotecă se schimbă mai târziu, masa aceasta rămâne la fel. O poți edita sau șterge din „Ziua mea”.' }),
  );
  const butoaneConfirmare = () => butoaneScanare(
    buton({ text: st.data === dataLocala() ? 'Adaugă la nutriția de azi' : `Adaugă în ${afiseazaData(st.data)}`, icon: 'bifa', tip: 'principal', lat: true, onclick: salveazaScanareInZi }),
    buton({ text: 'Înapoi', tip: 'fantoma', lat: true, onclick: () => pasRevizuireScanare() }),
  );
  butoaneConfirmare();
  scanare.ctrl.caseta.scrollTop = 0;
}

async function salveazaScanareInZi() {
  if (scanare.salvareInCurs) return;
  const st = scanare.salvare;
  let intrare;
  try {
    const articole = articoleScanare().map(instantaneuArticolScanare);
    if (articole.some(x => !x)) throw new Error('Unele alimente nu au valori complete.');
    intrare = intrareDinScanare({ id: idNutritieNou(), masa: st.masa, nume: st.nume, articole, ora: st.ora, portieIndividuala: scanare.rezultat.portieIndividuala, sursa: scanare.faraPoza ? 'alimente' : 'scanare' });
  } catch (err) { notifica(err.message, 'eroare'); return; }
  scanare.salvareInCurs = true;
  try {
    const zi = (await citesteZiNutritieSalvata(st.data)) || { data: st.data, mese: [] };
    await salveazaZiNutritie({ ...zi, data: st.data, mese: [...zi.mese, intrare] });
  } catch (err) {
    console.error(err);
    scanare.salvareInCurs = false;
    notifica(mesajEroareSalvare(err, 'Masa nu a putut fi salvată. Încearcă din nou.'), 'eroare');
    return;
  }
  scanare.salvareInCurs = false;
  const data = st.data;
  // Istoricul (cu miniatura) se scrie în fundal: masa e deja salvată, dialogul se poate închide imediat.
  if (!scanare.faraPoza && typeof inregistreazaScanareInIstoric === 'function') inregistreazaScanareInIstoric({ intrare, data, blob: scanare.imagine && scanare.imagine.blob, tokeni: scanare.tokeni });
  inchideScanare();
  notifica(`${intrare.nume}: ${Math.round(intrare.valoriPortie.kcal)} kcal adăugate la ${numeMasa(intrare.masa).toLowerCase()}${data === dataLocala() ? '' : `, ${afiseazaData(data)}`}.`, 'succes', 6000, {
    text: 'Vezi ziua', onclick: () => { dataZiNutritie = data; arataEcran('ecran-nutritie'); arataFilaNutritie('zi'); },
  });
  if (typeof ecranCurent !== 'undefined' && ecranCurent === 'ecran-masa') randeazaAcasaMasa();
  if (typeof ziNutritie !== 'undefined' && ziNutritie.data === data && typeof ecranCurent !== 'undefined' && ecranCurent === 'ecran-nutritie') randeazaZiNutritie({ reincarca: true });
}

// ---------- O masă din poză deja salvată în zi ----------
function deschideIntrareScanata(i) {
  let articole = i.scanare.articole.map(a => ({ ...a }));
  let masa = i.masa;
  const fmt = x => String(Math.round(x * 10) / 10).replace('.', ',');
  const lista = el('ul', { class: 'scan-salvate' });
  const total = el('div', { class: 'scan-total' });
  const nume = el('input', { type: 'text', maxlength: '80', value: i.nume, 'aria-label': 'Numele mesei' });
  const selectMasa = el('select', { 'aria-label': 'Masa' }, MESE_TOATE.map(m => el('option', { value: m.id, text: m.nume })));
  selectMasa.value = masa;
  selectMasa.addEventListener('change', () => { masa = selectMasa.value; });
  const eroare = el('p', { class: 'scan-eroare-mica', role: 'alert' });
  const deseneazaTotal = () => {
    const v = sumaArticoleScanate(articole);
    total.replaceChildren(panouNutritional(v, 'în total'));
  };
  const deseneazaLista = () => {
    lista.replaceChildren(...articole.map((a, k) => {
      const valoriEl = el('span', { class: 'nota nota-mica', text: `${Math.round(a.valori.kcal)} kcal · P ${fmt(a.valori.proteine)} · C ${fmt(a.valori.carbohidrati)} · G ${fmt(a.valori.grasimi)}` });
      let camp = el('span', { class: 'nota', text: `${fmt(a.cantitate || 0)} ${a.unitate || ''}` });
      if (articolScanatEditabil(a)) {
        camp = el('input', { type: 'number', inputmode: 'decimal', min: '0.1', max: '5000', step: 'any', value: String(a.cantitate), 'aria-label': `Cantitate ${a.nume}` });
        camp.addEventListener('input', () => {
          try { articole[k] = scaleazaArticolScanat(articole[k], parseFloat(String(camp.value).replace(',', '.'))); eroare.textContent = ''; }
          catch (err) { eroare.textContent = err.message; return; }
          const b = articole[k];
          valoriEl.textContent = `${Math.round(b.valori.kcal)} kcal · P ${fmt(b.valori.proteine)} · C ${fmt(b.valori.carbohidrati)} · G ${fmt(b.valori.grasimi)}`;
          deseneazaTotal();
        });
      }
      return el('li', { class: 'scan-salvat' }, [
        el('div', { class: 'scan-salvat-sus' }, [
          el('strong', { text: a.nume }),
          buton({ icon: 'cos', tip: 'fantoma', mic: true, eticheta: `Scoate ${a.nume}`, onclick: () => { articole = articole.filter((_, j) => j !== k); deseneazaLista(); deseneazaTotal(); } }),
        ]),
        el('div', { class: 'scan-salvat-cant' }, [camp, articolScanatEditabil(a) ? el('span', { class: 'nota', text: a.unitate || '' }) : null, a.estimat ? el('span', { class: 'scan-insigna', text: 'estimat din poză' }) : null]),
        valoriEl,
        el('span', { class: 'nota nota-mica', text: [a.sursa.eticheta || a.sursa.tip, a.sursa.nume].filter(Boolean).join(' · ') + (a.sursa.preluat ? ` · preluat ${a.sursa.preluat}` : '') }),
      ]);
    }));
  };
  deseneazaLista(); deseneazaTotal();
  const d = deschideDialog({
    titlu: i.sursa === 'alimente' ? 'Alimente adăugate' : 'Masă din poză',
    continut: el('div', {}, [
      el('p', { class: 'nota', text: `${numeMasa(i.masa)} · ${textStareIntrare(i)}${i.ora ? ` · ${i.ora}` : ''}` }),
      el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Numele mesei' }), nume]),
      el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Masa' }), selectMasa]),
      total, lista, eroare,
      el('p', { class: 'nota nota-mica', text: 'Valorile sunt cele salvate când ai adăugat masa; la o cantitate nouă se recalculează din aceleași valori (la 100 g sau pe porție), nu din baza de date de acum.' }),
      el('div', { class: 'rand-butoane mt' }, [buton({ text: 'Scoate din zi', icon: 'cos', tip: 'fantoma', mic: true, onclick: () => d.inchide(() => scoateIntrarea(i)) })]),
    ]),
    butoane: [
      buton({ text: 'Închide', tip: 'fantoma', onclick: () => d.inchide() }),
      buton({ text: 'Salvează', tip: 'principal', onclick: async () => {
        let noua;
        try { noua = modificaIntrareScanata(i, { nume: nume.value, masa, articole }); } catch (err) { eroare.textContent = err.message; return; }
        d.inchide();
        await inlocuiesteIntrarea(noua);
      } }),
    ],
  });
}

