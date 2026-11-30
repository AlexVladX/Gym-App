// Etapa 7, funcția 4: codul de bare — scannerul (camera), căutarea produsului (întâi în alimentele tale, apoi în
// Open Food Facts prin funcția „scanare”, acțiunea „cod”), confirmarea și cele trei variante pentru un produs negăsit.
// Logica fără DOM e în cod-bare.js. Cititorul: BarcodeDetector unde există (Chrome pe Android), altfel zxing-wasm
// (vendor/zxing/), încărcat doar la prima deschidere a scannerului și păstrat de sw.js în cache-ul „jurnal-zxing”.

const VERSIUNE_ZXING = '3.1.8';
const FORMATE_DETECTOR = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const FORMATE_ZXING = ['EAN13', 'EAN8', 'UPCA', 'UPCE'];
const codBare = { ctrl: null, flux: null, cititor: null, timer: null, activ: false, tinta: null, cerere: null, lanterna: false, laVizibilitate: null };
let promisiuneZxing = null;

// tinta (opțional): { masa, data } — din „+” (Ziua mea) sau din foaia „Adaugă alimente”.
// Sau { laProdus(aliment, grame), laRenuntare() } — din editorul unei mese (Partea 2): produsul confirmat nu se adaugă în zi,
// ci se dă înapoi editorului (alimentul tot se salvează în Alimente, cu codul); la închidere fără produs → laRenuntare().
function deschideCodBare(tinta = null) {
  opresteCamera();
  codBare.tinta = tinta && typeof tinta === 'object' && !(tinta instanceof Event) ? tinta : null;
  codBare.terminat = false;
  codBare.ctrl = deschideDialog({ titlu: 'Cod de bare', continut: el('div', { class: 'cod-zona' }), butoane: [], laAnulare: inchideResurseCod });
  codBare.ctrl.caseta.classList.add('dialog-scanare', 'dialog-cod');
  pasScannerCod();
}

function zonaCod() { return codBare.ctrl && dialogDeschis === codBare.ctrl ? codBare.ctrl.caseta.querySelector('.cod-zona') : null; }
function puneCod(...copii) { const z = zonaCod(); if (z) z.replaceChildren(...copii.filter(Boolean)); }
function butoaneCod(...b) { if (zonaCod()) codBare.ctrl.caseta.querySelector('.dialog-butoane').replaceChildren(...b.filter(Boolean)); }
function titluCod(t) { if (zonaCod()) codBare.ctrl.caseta.querySelector('h2').textContent = t; }
function inchideCod() { if (codBare.ctrl && dialogDeschis === codBare.ctrl) codBare.ctrl.inchide(inchideResurseCod); }
function inchideResurseCod() {
  opresteCamera();
  if (codBare.cerere) codBare.cerere.abort();
  codBare.cerere = null;
  const t = codBare.tinta;
  if (t && typeof t.laRenuntare === 'function' && !codBare.terminat) { codBare.terminat = true; setTimeout(() => t.laRenuntare(), 0); }
}
function pentruEditor() { return Boolean(codBare.tinta && typeof codBare.tinta.laProdus === 'function'); }
function opresteCamera() {
  codBare.activ = false;
  clearTimeout(codBare.timer);
  if (codBare.flux) codBare.flux.getTracks().forEach(t => t.stop());
  codBare.flux = null;
  codBare.lanterna = false;
  if (codBare.laVizibilitate) document.removeEventListener('visibilitychange', codBare.laVizibilitate);
  codBare.laVizibilitate = null;
}

// ---------- Scannerul ----------
function pasScannerCod(mesaj = '') {
  titluCod('Cod de bare');
  opresteCamera();
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return pasManualCod('Camera nu poate fi folosită în acest browser. Scrie codul de sub bare.');
  const video = el('video', { class: 'cod-video', playsinline: '', muted: '', autoplay: '', 'aria-label': 'Imaginea camerei' });
  video.muted = true;
  const stare = el('p', { class: 'cod-stare', role: 'status', text: mesaj || 'Pornesc camera…' });
  const lanterna = el('button', { type: 'button', class: 'cod-lanterna ascuns', 'aria-pressed': 'false', 'aria-label': 'Lanterna', onclick: () => comutaLanterna(lanterna) }, [el('span', { text: 'Lanternă' })]);
  puneCod(
    el('div', { class: 'cod-camera' }, [video, el('div', { class: 'cod-cadru', 'aria-hidden': 'true' }, [el('span', { class: 'cod-linie' })]), lanterna]),
    stare,
    el('p', { class: 'nota nota-mica', text: 'Ține codul de bare în cadru, drept și la 10–20 cm. Merge și cu ambalajul în mână.' }),
  );
  butoaneCod(
    buton({ text: 'Introdu codul manual', icon: 'editeaza', tip: 'secundar', lat: true, onclick: () => { opresteCamera(); pasManualCod(); } }),
    buton({ text: 'Închide', tip: 'fantoma', lat: true, onclick: inchideCod }),
  );
  porneste(video, stare, lanterna);
}

async function porneste(video, stare, lanterna) {
  let flux;
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  } catch (err) {
    console.warn(err);
    if (!zonaCod()) return;
    if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) return pasPermisiuneCod();
    return pasManualCod(err && err.name === 'NotFoundError' ? 'Nu am găsit nicio cameră. Scrie codul de sub bare.' : 'Camera nu a putut fi pornită. Scrie codul de sub bare.');
  }
  if (!zonaCod() || !video.isConnected) { flux.getTracks().forEach(t => t.stop()); return; }
  codBare.flux = flux;
  codBare.activ = true;
  video.srcObject = flux;
  try { await video.play(); } catch (_) { /* iOS pornește oricum, cu autoplay + muted */ }
  const pista = flux.getVideoTracks()[0];
  const cap = pista && pista.getCapabilities ? pista.getCapabilities() : {};
  if (cap && cap.torch) lanterna.classList.remove('ascuns');
  // Aplicația trece în fundal: camera se oprește (iOS o oprește oricum); la întoarcere, scannerul repornește.
  codBare.laVizibilitate = () => { if (document.visibilityState === 'hidden' && codBare.activ) { opresteCamera(); pasScannerCod('Camera a fost oprită când ai ieșit din aplicație.'); } };
  document.addEventListener('visibilitychange', codBare.laVizibilitate);
  try {
    if (!codBare.cititor) {
      stare.textContent = 'Pregătesc cititorul de coduri…';
      codBare.cititor = await alegeCititor();
    }
  } catch (err) {
    console.warn(err);
    if (!zonaCod()) return;
    opresteCamera();
    return pasManualCod(navigator.onLine === false
      ? 'Cititorul de coduri se descarcă o singură dată (la prima folosire) și acum nu ai internet. Scrie codul de sub bare: produsele salvate le găsesc și fără internet.'
      : 'Cititorul de coduri nu a putut fi încărcat. Scrie codul de sub bare.');
  }
  if (!codBare.activ) return;
  stare.textContent = 'Caut un cod de bare…';
  bucla(video, stare);
}

// Un cadru la ~150 ms; un cod cu cifra de control greșită (citire parțială) se ignoră și se caută mai departe.
function bucla(video, stare) {
  if (!codBare.activ) return;
  codBare.timer = setTimeout(async () => {
    if (!codBare.activ) return;
    let text = null;
    try { text = video.readyState >= 2 ? await codBare.cititor(video) : null; } catch (err) { console.warn(err); }
    if (!codBare.activ) return;
    const v = text ? valideazaCod(text) : null;
    if (v && v.valid) {
      opresteCamera();
      if (navigator.vibrate) navigator.vibrate(40);
      return cautaProdusCod(v);
    }
    if (text) stare.textContent = 'Codul nu s-a citit complet. Ține telefonul nemișcat.';
    bucla(video, stare);
  }, 150);
}

async function alegeCititor() {
  if (typeof BarcodeDetector === 'function') {
    try {
      const suportate = await BarcodeDetector.getSupportedFormats();
      const formate = FORMATE_DETECTOR.filter(f => suportate.includes(f));
      if (formate.includes('ean_13')) {
        const d = new BarcodeDetector({ formats: formate });
        return async video => { const r = await d.detect(video); return r && r[0] ? r[0].rawValue : null; };
      }
    } catch (_) { /* trecem la zxing */ }
  }
  const Z = await incarcaZxing();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  // Doar zona din cadru (centrul imaginii, bandă orizontală): mai rapid și mai puține citiri greșite.
  return async video => {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) return null;
    const lz = Math.round(w * 0.86), iz = Math.round(Math.min(h * 0.5, lz * 0.6));
    const scara = Math.min(1, 960 / lz);
    canvas.width = Math.round(lz * scara); canvas.height = Math.round(iz * scara);
    ctx.drawImage(video, (w - lz) / 2, (h - iz) / 2, lz, iz, 0, 0, canvas.width, canvas.height);
    const r = await Z.readBarcodes(ctx.getImageData(0, 0, canvas.width, canvas.height), { formats: FORMATE_ZXING, tryHarder: true, maxNumberOfSymbols: 1 });
    const bun = (r || []).find(x => x.isValid && x.text);
    return bun ? bun.text : null;
  };
}

function incarcaZxing() {
  if (promisiuneZxing) return promisiuneZxing;
  const baza = new URL('vendor/zxing/', document.baseURI).href;
  promisiuneZxing = new Promise((ok, no) => {
    if (typeof ZXingWASM !== 'undefined') return ok();
    const s = el('script', { src: `${baza}zxing-reader.js?zx=${VERSIUNE_ZXING}` });
    s.onload = () => ok();
    s.onerror = () => { s.remove(); no(new Error('zxing')); };
    document.head.append(s);
  }).then(async () => {
    await ZXingWASM.prepareZXingModule({
      overrides: { locateFile: (f, prefix) => (f.endsWith('.wasm') ? `${baza}${f}?zx=${VERSIUNE_ZXING}` : prefix + f) },
      fireImmediately: true,
    });
    return ZXingWASM;
  }).catch(err => { promisiuneZxing = null; throw err; });
  return promisiuneZxing;
}

async function comutaLanterna(b) {
  const pista = codBare.flux && codBare.flux.getVideoTracks()[0];
  if (!pista) return;
  try {
    await pista.applyConstraints({ advanced: [{ torch: !codBare.lanterna }] });
    codBare.lanterna = !codBare.lanterna;
    b.setAttribute('aria-pressed', String(codBare.lanterna));
    b.classList.toggle('activ', codBare.lanterna);
  } catch (_) { b.classList.add('ascuns'); }
}

// Camera refuzată: cum o permiți pe iPhone, plus codul scris de mână.
function pasPermisiuneCod() {
  pasManualCod('', el('div', { class: 'scan-atentie cod-permisiune', role: 'note' }, [
    el('strong', { text: 'Aplicația nu are voie să folosească camera.' }),
    el('ol', {}, [
      el('li', { text: 'Pe iPhone: Setări → Aplicații → Safari → Cameră → „Întreabă” sau „Permite”.' }),
      el('li', { text: 'Dacă ai deschis aplicația din Safari: butonul „aA” din bara de adrese → Setări site web → Cameră → Permite.' }),
      el('li', { text: 'Dacă o folosești de pe ecranul principal: închide-o complet (glisează în sus) și deschide-o din nou.' }),
    ]),
    el('p', { class: 'nota', text: 'Până atunci, scrie codul de sub bare:' }),
  ]));
  butoaneCod(
    buton({ text: 'Încearcă din nou camera', icon: 'camera', tip: 'secundar', lat: true, onclick: () => pasScannerCod() }),
    buton({ text: 'Închide', tip: 'fantoma', lat: true, onclick: inchideCod }),
  );
}

// ---------- Codul scris de mână ----------
function pasManualCod(mesaj = '', extra = null) {
  titluCod('Cod de bare');
  const input = el('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9 ]*', maxlength: '20', autocomplete: 'off', class: 'cod-input', placeholder: 'ex.: 5941234567890', 'aria-label': 'Codul de bare' });
  const eroare = el('p', { class: 'scan-eroare ascuns', role: 'alert' });
  const trimite = () => {
    const v = valideazaCod(input.value);
    if (!v.valid) { eroare.textContent = v.motiv; eroare.classList.remove('ascuns'); input.focus(); return; }
    cautaProdusCod(v);
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); trimite(); } });
  puneCod(
    mesaj ? el('p', { class: 'scan-atentie', text: mesaj }) : null,
    extra,
    el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Cifrele de sub bare (8, 12 sau 13)' }), input]),
    eroare,
  );
  if (!extra) butoaneCod(
    buton({ text: 'Caută produsul', icon: 'cauta', tip: 'principal', lat: true, onclick: trimite }),
    navigator.mediaDevices && navigator.mediaDevices.getUserMedia ? buton({ text: 'Scanează cu camera', icon: 'camera', tip: 'fantoma', lat: true, onclick: () => pasScannerCod() }) : null,
    buton({ text: 'Închide', tip: 'fantoma', lat: true, onclick: inchideCod }),
  );
  else zonaCod().append(buton({ text: 'Caută produsul', icon: 'cauta', tip: 'principal', lat: true, onclick: trimite }));
  setTimeout(() => { if (input.isConnected && !extra) input.focus(); }, 60);
}

// ---------- Căutarea produsului ----------
// 1) alimentele tale (pe loc, și fără internet); 2) Open Food Facts (cont + internet).
async function cautaProdusCod(v) {
  const local = gasesteAlimentDupaCod(alimenteMele, v);
  if (local) return pasConfirmareCod({ produs: produsDinAliment(local), cod: local.cod, sursa: 'local', aliment: local });
  if (navigator.onLine === false) return pasNegasitCod(v, 'Produsul nu e în alimentele tale, iar căutarea în Open Food Facts are nevoie de internet. Îl poți adăuga acum cu valorile de pe etichetă.');
  if (!sinc.utilizator || !sinc.adaptor || typeof sinc.adaptor.functie !== 'function') {
    return pasNegasitCod(v, 'Produsul nu e în alimentele tale. Pentru produsele noi, căutarea în Open Food Facts are nevoie de cont (Setări → Cont) și de internet. Îl poți adăuga acum cu valorile de pe etichetă.');
  }
  const ctrl = new AbortController();
  codBare.cerere = ctrl;
  puneCod(el('div', { class: 'scan-progres', role: 'status' }, [el('span', { class: 'scan-rotita', 'aria-hidden': 'true' }), el('span', { text: `Caut codul ${v.cod} în Open Food Facts…` })]));
  butoaneCod(buton({ text: 'Oprește', tip: 'fantoma', lat: true, onclick: () => ctrl.abort() }));
  let r;
  try {
    r = await sinc.adaptor.functie('scanare', { actiune: 'cod', cod: v.cod }, { semnal: ctrl.signal });
    if (ctrl.signal.aborted) throw Object.assign(new Error('oprit'), { cod: 'anulat' });
  } catch (err) {
    if (codBare.cerere === ctrl) codBare.cerere = null;
    if (!zonaCod()) return;
    if (ctrl.signal.aborted) return pasManualCod();
    console.warn(err);
    const m = mesajEroareScanare(err);
    return pasNegasitCod(v, `${m.titlu}. ${m.text || ''}`.trim(), { reincearca: true });
  }
  codBare.cerere = null;
  if (!zonaCod()) return;
  if (!r || !r.gasit) return pasNegasitCod(v, `Produsul cu codul ${v.cod} nu e în Open Food Facts.`);
  const produs = produsDinOFF(r.produs, { cod: r.cod || v.cod, preluat: r.preluat || dataLocala() });
  if (!produs) return pasNegasitCod(v, 'Răspunsul Open Food Facts nu are formatul așteptat.');
  pasConfirmareCod({ produs, cod: v.cod, sursa: 'off' });
}

// ---------- Produs negăsit: poză cu eticheta, valori scrise de mână sau căutare după nume (toate păstrează codul) ----------
function pasNegasitCod(v, mesaj, { reincearca = false } = {}) {
  titluCod('Produs negăsit');
  const online = navigator.onLine !== false && sinc.utilizator && sinc.adaptor && typeof sinc.adaptor.functie === 'function';
  const foto = el('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'ascuns-vizual', tabindex: '-1', 'aria-hidden': 'true' });
  foto.addEventListener('change', () => { const f = foto.files && foto.files[0]; foto.value = ''; if (f) citesteEticheta(v, f); });
  const varianta = (icon, titlu, detaliu, f, dezactivat = false) => el('button', { type: 'button', class: 'scan-alegere cod-varianta', disabled: dezactivat ? '' : null, onclick: f }, [
    el('span', { class: 'scan-alegere-icon' }, [iconita(icon)]), el('strong', { text: titlu }), el('span', { class: 'nota', text: detaliu })]);
  const gol = { cod: v.cod, nume: '', marca: '', per100: { kcal: null, proteine: null, carbohidrati: null, grasimi: null, fibre: null }, portieGrame: null, ambalajGrame: null, avertizari: [], complet: false, url: '', preluat: '' };
  puneCod(
    el('p', { class: 'scan-atentie', text: mesaj }),
    el('p', { class: 'nota', text: `Cod: ${v.cod} (${v.format}). Îl salvez cu alimentul, ca data viitoare să-l găsesc pe loc.` }),
    el('div', { class: 'cod-variante' }, [
      varianta('camera', 'Fotografiază eticheta nutrițională', online ? 'citesc valorile la 100 g; tu le verifici' : 'are nevoie de cont și de internet', () => foto.click(), !online),
      varianta('editeaza', 'Scrie valorile de pe etichetă', 'calorii, proteine, carbohidrați, grăsimi la 100 g', () => pasConfirmareCod({ produs: gol, cod: v.cod, sursa: 'manual' })),
      varianta('cauta', 'Caută după nume', 'în alimentele din aplicație și în USDA', () => pasCautareNumeCod(v)),
    ]),
    foto,
  );
  butoaneCod(
    reincearca ? buton({ text: 'Încearcă din nou', icon: 'cauta', tip: 'secundar', lat: true, onclick: () => cautaProdusCod(v) }) : null,
    buton({ text: 'Scanează alt cod', icon: 'codbare', tip: 'fantoma', lat: true, onclick: () => pasScannerCod() }),
    buton({ text: 'Închide', tip: 'fantoma', lat: true, onclick: inchideCod }),
  );
}

async function citesteEticheta(v, f) {
  const problema = verificaFisierScanare(f);
  if (problema) return pasNegasitCod(v, problema);
  const ctrl = new AbortController();
  codBare.cerere = ctrl;
  puneCod(el('div', { class: 'scan-progres', role: 'status' }, [el('span', { class: 'scan-rotita', 'aria-hidden': 'true' }), el('span', { text: 'Citesc eticheta nutrițională…' })]));
  butoaneCod(buton({ text: 'Oprește', tip: 'fantoma', lat: true, onclick: () => ctrl.abort() }));
  let r;
  try {
    const img = await pregatesteImagineScanare(f);
    r = await sinc.adaptor.functie('scanare', { actiune: 'eticheta', imagine: await base64Blob(img.blob), tip: 'image/jpeg', nota: '' }, { semnal: ctrl.signal });
    if (ctrl.signal.aborted) throw Object.assign(new Error('oprit'), { cod: 'anulat' });
    if (typeof noteazaScanareReusita === 'function') noteazaScanareReusita(r);
  } catch (err) {
    codBare.cerere = null;
    if (!zonaCod()) return;
    if (ctrl.signal.aborted) return pasNegasitCod(v, 'Citirea etichetei a fost oprită.');
    console.warn(err);
    const m = mesajEroareScanare(err);
    return pasNegasitCod(v, `${m.titlu}. ${m.text || ''}`.trim());
  }
  codBare.cerere = null;
  if (!zonaCod()) return;
  const per100 = r && r.per100;
  if (!r || !r.lizibil || !per100) return pasNegasitCod(v, (r && r.observatii) || 'Nu am putut citi valorile de pe etichetă. Fă o poză mai apropiată, dreaptă, cu tabelul întreg — sau scrie valorile.');
  const produs = { cod: v.cod, nume: r.nume || '', marca: r.marca || '', per100, portieGrame: r.portieGrame || null, ambalajGrame: null, url: '', preluat: '', complet: false,
    avertizari: ['Valorile au fost citite din poză de AI: verifică fiecare cifră cu eticheta înainte de salvare.', r.observatii].filter(Boolean) };
  pasConfirmareCod({ produs, cod: v.cod, sursa: 'eticheta' });
}

function pasCautareNumeCod(v) {
  titluCod('Caută după nume');
  const rezultate = el('div', { class: 'scan-variante', role: 'group', 'aria-label': 'Rezultate' });
  const input = el('input', { type: 'search', maxlength: '80', placeholder: 'ex.: iaurt grecesc, fulgi de ovăz', 'aria-label': 'Numele produsului', autocomplete: 'off' });
  let externe = null;
  const alege = c => {
    const pr = { cod: v.cod, nume: c.nume, marca: '', per100: { kcal: c.per100.kcal, proteine: c.per100.proteine, carbohidrati: c.per100.carbohidrati, grasimi: c.per100.grasimi, fibre: c.per100.fibre },
      portieGrame: c.portii && c.portii[0] && c.portii[0].nume === 'porție' ? c.portii[0].grame : null, ambalajGrame: null, avertizari: ['Valorile sunt ale alimentului ales, nu ale produsului scanat: compară-le cu eticheta.'], complet: true, url: c.url || '', preluat: c.preluat || '' };
    const propriu = c.tip === 'local' && String(c.id).startsWith('u-') ? alimenteMele.find(a => a.id === c.id) : null;
    pasConfirmareCod({ produs: pr, cod: v.cod, sursa: 'cautare', textSursa: c.eticheta, aliment: propriu });
  };
  const deseneaza = () => {
    const t = input.value.trim();
    if (t.length < 2) { rezultate.replaceChildren(); return; }
    const locale = cautaLocalScanare(t, { preparare: 'necunoscut' }, toateAlimentele(), [], indexNutritie).filter(c => c.tip !== 'reteta' && c.per100);
    const ext = externe && externe.text === t ? externe : null;
    const butoaneRez = [...locale, ...(ext && ext.candidati ? ext.candidati : [])].map(c => el('button', { type: 'button', class: 'scan-varianta', onclick: () => alege(c) }, [
      el('span', { class: 'scan-varianta-nume', text: c.nume }), el('span', { class: 'nota nota-mica', text: `${c.eticheta} · ${Math.round(c.per100.kcal)} kcal / 100 g` })]));
    rezultate.replaceChildren(...[
      ...butoaneRez,
      ext && ext.eroare ? el('p', { class: 'nota nota-mica', text: ext.eroare }) : null,
      ext && !ext.eroare && !ext.candidati.length ? el('p', { class: 'nota nota-mica', text: 'Nimic în USDA pentru acest nume. Încearcă în engleză (ex. „oats”).' }) : null,
      !ext ? buton({ text: `Caută „${t}” și în USDA`, icon: 'cauta', tip: 'fantoma', mic: true, onclick: () => cautaExtern(t) }) : null,
    ].filter(Boolean));
  };
  const cautaExtern = async t => {
    if (navigator.onLine === false || !sinc.utilizator || !sinc.adaptor) { externe = { text: t, candidati: [], eroare: navigator.onLine === false ? 'Fără internet: caută doar în aplicație.' : 'Căutarea în USDA cere contul din cloud (Setări → Cont).' }; return deseneaza(); }
    try {
      const r = await sinc.adaptor.functie('scanare', { actiune: 'cauta', cereri: [{ id: 'r', text: t, ambalat: false, marca: '' }] });
      const lista = (r && r.rezultate && r.rezultate[0] && r.rezultate[0].candidati) || [];
      externe = { text: t, candidati: ordoneazaExterneScanare({ nume: t, numeEn: t, preparare: 'necunoscut' }, lista).candidati.filter(c => c.per100), eroare: r && r.avertizari && r.avertizari[0] };
    } catch (err) { externe = { text: t, candidati: [], eroare: mesajEroareScanare(err).text || 'Căutarea nu a reușit.' }; }
    if (input.isConnected) deseneaza();
  };
  input.addEventListener('input', deseneaza);
  puneCod(
    el('p', { class: 'nota', text: `Alege un aliment asemănător. Îl salvez cu codul ${v.cod}, ca data viitoare să-l găsesc pe loc.` }),
    el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Numele produsului' }), input]),
    rezultate,
  );
  butoaneCod(buton({ text: 'Înapoi', tip: 'fantoma', lat: true, onclick: () => pasNegasitCod(v, `Produsul cu codul ${v.cod} nu a fost găsit.`) }));
  setTimeout(() => input.focus(), 60);
}

// ---------- Confirmarea: nimic nu se salvează fără tine ----------
// sursa: 'local' (alimentele tale), 'off', 'eticheta', 'manual', 'cautare'. aliment: alimentul tău existent (se actualizează).
function pasConfirmareCod({ produs, cod, sursa, textSursa = '', aliment = null }) {
  titluCod(sursa === 'local' ? 'Produs găsit' : sursa === 'off' ? 'Produs găsit' : 'Verifică produsul');
  const t = codBare.tinta || {};
  const st = { nume: produs.nume, marca: produs.marca || '', cod, per100: { ...produs.per100 }, masa: t.masa || masaDupaOra(), data: t.data || dataLocala(),
    grame: (aliment && aliment.ultimaCantitate) || produs.portieGrame || 100 };
  const deschiseValori = sursa === 'manual' || sursa === 'eticheta' || !produs.complet;
  const fmt = x => (x == null ? '–' : String(Math.round(x * 10) / 10).replace('.', ','));
  const NUME_V = [['kcal', 'Calorii', 'kcal'], ['proteine', 'Proteine', 'g'], ['carbohidrati', 'Carbohidrați', 'g'], ['grasimi', 'Grăsimi', 'g'], ['fibre', 'Fibre', 'g']];

  const nume = el('input', { type: 'text', maxlength: '80', value: st.nume, placeholder: 'ex.: Iaurt grecesc 10%', 'aria-label': 'Numele produsului' });
  nume.addEventListener('input', () => { st.nume = nume.value; });
  const marca = el('input', { type: 'text', maxlength: '60', value: st.marca, placeholder: 'opțional', 'aria-label': 'Marca' });
  marca.addEventListener('input', () => { st.marca = marca.value; });
  const codIn = el('input', { type: 'text', inputmode: 'numeric', maxlength: '14', value: st.cod, 'aria-label': 'Codul de bare' });
  codIn.addEventListener('input', () => { st.cod = codIn.value.replace(/\D/g, ''); });

  const campuriValori = NUME_V.map(([c, et, u]) => {
    const i = el('input', { type: 'text', inputmode: 'decimal', maxlength: '6', value: st.per100[c] == null ? '' : String(st.per100[c]).replace('.', ','), placeholder: c === 'fibre' ? '0' : '', 'aria-label': `${et} la 100 g` });
    i.addEventListener('input', () => { st.per100[c] = i.value; actualizeaza(); });
    return el('label', { class: 'camp cod-camp-valoare' }, [el('span', { class: 'camp-eticheta', text: `${et} (${u})` }), i]);
  });
  const valori = el('div', { class: 'cod-valori' + (deschiseValori ? '' : ' ascuns') }, [el('p', { class: 'nota nota-mica', text: 'Valori la 100 g, de pe eticheta produsului.' }), el('div', { class: 'cod-valori-grila' }, campuriValori)]);
  const rezumat100 = el('p', { class: 'cod-per100' });
  const corecteaza = deschiseValori ? null : buton({ text: 'Corectează valorile', icon: 'editeaza', tip: 'fantoma', mic: true, onclick: () => { valori.classList.remove('ascuns'); corecteaza.remove(); } });

  const grame = el('input', { type: 'text', inputmode: 'decimal', maxlength: '6', value: String(st.grame).replace('.', ','), class: 'cod-grame', 'aria-label': 'Cantitatea în grame' });
  grame.addEventListener('input', () => { st.grame = Number(grame.value.replace(',', '.')); actualizeaza(); });
  const rapide = el('div', { class: 'scan-chips cod-rapide' }, cantitatiRapide({ ...produs, portieGrame: produs.portieGrame || (aliment && Array.isArray(aliment.buc) && aliment.buc[1] === 'porție' ? aliment.buc[0] : null) }, aliment && aliment.ultimaCantitate).map(q =>
    el('button', { type: 'button', class: 'chip', onclick: () => { st.grame = q.grame; grame.value = String(q.grame).replace('.', ','); actualizeaza(); } }, [el('span', { text: q.eticheta })])));
  const totalPortie = el('div', { class: 'scan-total cod-total', 'aria-live': 'polite' });
  const eroare = el('p', { class: 'scan-eroare ascuns', role: 'alert' });

  const chipuri = el('div', { class: 'scan-chips scan-mese', role: 'radiogroup', 'aria-label': 'Masa' });
  const deseneazaChipuri = () => chipuri.replaceChildren(...MESE_TOATE.map(m => el('button', {
    type: 'button', class: 'chip' + (st.masa === m.id ? ' activ' : ''), role: 'radio', 'aria-checked': String(st.masa === m.id),
    onclick: () => { st.masa = m.id; deseneazaChipuri(); butoane(); },
  }, [el('span', { text: m.nume })])));
  deseneazaChipuri();

  function actualizeaza() {
    const v = valideazaValoriManuale(st.per100);
    rezumat100.textContent = v.ok ? `La 100 g: ${fmt(v.per100.kcal)} kcal · P ${fmt(v.per100.proteine)} g · C ${fmt(v.per100.carbohidrati)} g · G ${fmt(v.per100.grasimi)} g · fibre ${fmt(v.per100.fibre)} g`
      : 'La 100 g: completează valorile de mai jos.';
    const g = st.grame;
    if (v.ok && g > 0 && g <= 5000) {
      const a = articolDinProdus({ ...produs, per100: v.per100 }, g);
      totalPortie.replaceChildren(el('strong', { text: `${fmt(a.valori.kcal)} kcal` }), el('span', { class: 'nota', text: ` pentru ${fmt(g)} g · P ${fmt(a.valori.proteine)} g · C ${fmt(a.valori.carbohidrati)} g · G ${fmt(a.valori.grasimi)} g` }));
    } else totalPortie.replaceChildren(el('span', { class: 'nota', text: g > 0 ? 'Completează valorile ca să vezi totalul.' : 'Scrie cantitatea în grame.' }));
  }
  actualizeaza();

  const linieSursa = sursa === 'off'
    ? el('p', { class: 'nota nota-mica cod-sursa' }, [el('span', { text: 'Sursa: ' }), produs.url ? el('a', { href: produs.url, target: '_blank', rel: 'noopener noreferrer', text: 'Open Food Facts' }) : el('span', { text: 'Open Food Facts' }), el('span', { text: produs.preluat ? ` · preluat ${afiseazaData(produs.preluat)}` : '' })])
    : el('p', { class: 'nota nota-mica cod-sursa', text: { local: 'Din alimentele tale (salvat cu acest cod).', eticheta: 'Sursa: eticheta produsului, citită din poză.', manual: 'Valori scrise de tine, de pe etichetă.', cautare: `Valori din: ${textSursa || 'aliment ales'}.` }[sursa] || '' });

  puneCod(
    produs.avertizari && produs.avertizari.length ? el('div', { class: 'scan-atentie', role: 'note' }, produs.avertizari.map(x => el('p', { text: x }))) : null,
    el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Produs' }), nume]),
    el('div', { class: 'scan-data-ora' }, [
      el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Marca' }), marca]),
      el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Cod de bare' }), codIn]),
    ]),
    rezumat100, linieSursa, corecteaza, valori,
    el('label', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Cât ai mâncat (grame)' }), grame]),
    rapide, totalPortie,
    pentruEditor() ? null : el('div', { class: 'camp' }, [el('span', { class: 'camp-eticheta', text: 'Masa' }), chipuri]),
    eroare,
    pentruEditor() ? el('p', { class: 'nota nota-mica', text: 'Se adaugă în masa pe care o editezi. Produsul se salvează și în Alimente, cu codul de bare.' }) : el('p', { class: 'nota nota-mica', text: sursa === 'local' ? 'Se adaugă ca „Mâncată”. Dacă schimbi valorile, se schimbă și alimentul salvat.' : 'Se adaugă ca „Mâncată” și produsul se salvează în Alimente, cu codul de bare: data viitoare îl găsesc pe loc, și fără internet.' }),
  );
  function butoane() {
    const numeMasaAleasa = (MESE_TOATE.find(m => m.id === st.masa) || { nume: 'masă' }).nume.toLowerCase();
    butoaneCod(
      buton({ text: pentruEditor() ? 'Adaugă în listă' : `Adaugă la ${numeMasaAleasa}${st.data === dataLocala() ? '' : `, ${afiseazaData(st.data)}`}`, icon: 'bifa', tip: 'principal', lat: true, onclick: () => salveazaCod({ produs, sursa, textSursa, aliment, st, eroare }) }),
      buton({ text: 'Scanează alt cod', icon: 'codbare', tip: 'fantoma', lat: true, onclick: () => pasScannerCod() }),
    );
  }
  butoane();
  codBare.ctrl.caseta.scrollTop = 0;
  if (!st.nume) setTimeout(() => nume.focus(), 60);
}

async function salveazaCod({ produs, sursa, textSursa, aliment, st, eroare }) {
  if (codBare.salvareInCurs) return;
  const arata = m => { eroare.textContent = m; eroare.classList.remove('ascuns'); eroare.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const v = valideazaValoriManuale(st.per100);
  if (!v.ok) return arata(v.eroare);
  if (!st.nume.trim()) return arata('Scrie numele produsului.');
  if (!(st.grame > 0 && st.grame <= 5000)) return arata('Scrie cât ai mâncat, în grame (între 1 și 5000).');
  const vc = valideazaCod(st.cod);
  if (!vc.valid) return arata(`Codul de bare: ${vc.motiv}`);
  const grame = Math.round(st.grame * 10) / 10;
  const pr = { ...produs, nume: st.nume.trim(), marca: st.marca.trim(), per100: v.per100 };
  const acum = Date.now();
  let al;
  try {
    if (aliment) {
      al = { ...aliment, nume: pr.nume, kcal: v.per100.kcal, proteine: v.per100.proteine, carbohidrati: v.per100.carbohidrati, grasimi: v.per100.grasimi, fibre: v.per100.fibre,
        cod: vc.cod, ultimaCantitate: grame, modificat: acum };
      if (pr.marca) al.marca = pr.marca; else delete al.marca;
    } else {
      al = { ...alimentDinProdus({ produs: pr, cod: vc.cod, id: idNutritieNou(), sursa: sursa === 'cautare' ? 'manual' : sursa, textSursa: sursa === 'cautare' ? `${textSursa} (ales pentru acest cod)` : '', acum }), ultimaCantitate: grame };
    }
  } catch (err) { return arata(err.message); }
  if (pentruEditor()) {
    codBare.salvareInCurs = true;
    try {
      await salveazaAlimentMeu(al);
      await reincarcaNutritie();
    } catch (err) {
      console.error(err);
      codBare.salvareInCurs = false;
      return arata(mesajEroareSalvare(err, 'Produsul nu a putut fi salvat. Încearcă din nou.'));
    }
    codBare.salvareInCurs = false;
    const t = codBare.tinta;
    codBare.terminat = true;
    inchideCod();
    t.laProdus(al, grame);
    return;
  }
  const articol = articolDinProdus(pr, grame, { sursaTip: 'local', idSursa: al.id, preluat: pr.preluat || '' });
  articol.sursa.eticheta = 'Alimentele tale';
  const intrare = intrareDinScanare({ id: idNutritieNou(), masa: st.masa, nume: pr.nume, articole: [articol], ora: oraAcumCod(), sursa: 'alimente' });
  codBare.salvareInCurs = true;
  try {
    await salveazaAlimentMeu(al);
    const zi = (await citesteZiNutritieSalvata(st.data)) || { data: st.data, mese: [] };
    await salveazaZiNutritie({ ...zi, data: st.data, mese: [...zi.mese, intrare] });
    await reincarcaNutritie();
  } catch (err) {
    console.error(err);
    codBare.salvareInCurs = false;
    return arata(mesajEroareSalvare(err, 'Produsul nu a putut fi salvat. Încearcă din nou.'));
  }
  codBare.salvareInCurs = false;
  const data = st.data;
  inchideCod();
  notifica(`${intrare.nume}: ${Math.round(intrare.valoriPortie.kcal)} kcal adăugate la ${numeMasa(intrare.masa).toLowerCase()}${data === dataLocala() ? '' : `, ${afiseazaData(data)}`}.`, 'succes', 6000, {
    text: 'Vezi ziua', onclick: () => { dataZiNutritie = data; arataEcran('ecran-nutritie'); arataFilaNutritie('zi'); },
  });
  if (typeof ecranCurent !== 'undefined' && ecranCurent === 'ecran-masa' && typeof randeazaAcasaMasa === 'function') randeazaAcasaMasa();
  if (typeof ziNutritie !== 'undefined' && ziNutritie.data === data && typeof ecranCurent !== 'undefined' && ecranCurent === 'ecran-nutritie') randeazaZiNutritie({ reincarca: true });
}

function oraAcumCod() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
