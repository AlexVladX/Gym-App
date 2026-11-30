# Jurnal de antrenament — arhitectură

Aplicație web (PWA) în JavaScript simplu, fără framework și fără pas de build.
Fișierele se urcă direct pe GitHub Pages. Datele stau pe telefon (IndexedDB). Doar dacă utilizatorul își face cont, se copiază și în contul lui (Supabase); pozele de la scanarea meselor se trimit la analiză (funcția `scanare`) și nu se păstrează pe server.

## Fișiere (în ordinea încărcării din index.html)

| Fișier | Rol |
|---|---|
| `db.js` | IndexedDB: deschidere, actualizare de schemă, citire/scriere pe fiecare store, copii automate |
| `validare.js` | Validarea și curățarea backupurilor (fără DOM, testabil în Node) |
| `exercitii.js` | Biblioteca de 118 exerciții, șabloane de antrenament, siluete SVG |
| `analiza.js` | Calcule: 1RM, volum, recorduri, sugestii de progresie, serii pe grupă, tendința greutății (fără DOM) |
| `statistici.js` | Statistici avansate (etapa 5): perioade, rezumate, evoluție, distribuție pe grupe, progresie, recorduri pe repetări (fără DOM) |
| `figuri.js` | Ilustrațiile exercițiilor: alege fișierul SVG din `ilustratii/` (generat de `tools/ilustratii/`) |
| `nutritie-alimente.js` | Nutriție: 165 de alimente cu valori la 100 g din USDA SR28 (generat de `tools/nutritie/genereaza.js`) |
| `nutritie-retete.js` | Nutriție: 150 de rețete, 30 pe fiecare masă (generat de `tools/nutritie/retete.js` din `tools/nutritie/retete/`) |
| `nutritie-calcul.js` | Nutriție: calcule (valori din grame, porții, distribuția energiei, etichete, alergeni), fără DOM |
| `nutritie-zi.js` | Nutriție (etapa 3): ținte (estimare Mifflin-St Jeor), mesele zilei, planificat vs. mâncat, validarea zilelor (fără DOM) |
| `nutritie-generator.js` | Nutriție (etapa 5): generarea inteligentă a planului zilei — filtre stricte, preferințe, optimizare pe ținte, raport (fără DOM) |
| `nutritie-analiza.js` | Nutriție (etapa 9): analiza pe perioadă — medii, distribuția macro, săptămâni, luni, obiective, consecvență (fără DOM) |
| `nutritie-cumparaturi.js` | Nutriție (etapa 10): lista de cumpărături — adună ingredientele meselor neîncepute pe aliment, categorii, rotunjire, suprapune bifele/scoaterile/cantitățile tale, export text (fără DOM) |
| `nutritie-imagini.js` | Nutriție: fotografia rețetei din bibliotecă (Pexels, locală, WebP), atribuirea și imaginea de rezervă |
| `catalog.js` | Biblioteca unificată: catalog + exercițiile și preferințele tale, grupe, alternative, validarea exercițiilor proprii |
| `ui.js` | Componente comune: `el`, iconițe, butoane, notificări, dialoguri (cu regulile de focus), stări goale, formatări (`plural`, `numarDe`) |
| `navigare.js` | Butonul/gestul „Înapoi”: istoricul browserului pentru ecrane și dialoguri |
| `grafice.js` | Grafice pe canvas, cu redesenare la redimensionare și valoare la atingere |
| `setari.js` | Setările (localStorage + incluse în backup) și ecranul Setări |
| `timer.js` | Timerul de odihnă dintre serii (salvat în `meta`, supraviețuiește reîncărcării) și semnalul sonor |
| `sesiune.js` | Antrenamentul în curs: exerciții, serii, ciornă, recorduri, închidere |
| `corp-calcul.js` | Calcule pentru Corp (etapa 6): tipuri și unități, media pe 7 zile, IMC, obiectiv, comparare (fără DOM) |
| `corp.js` | Ecranul Corp: greutate, profil și obiectiv, măsurători, corectare, comparare, poze de progres |
| `siguranta.js` | Siguranța datelor (etapa 8): Șterse recent cu anulare, verificarea datelor, export CSV, partajarea fișierelor, memento backup, avertizarea pentru două file |
| `realizari.js` | Realizări (etapa 7): nivel, obiectivul săptămânal, insigne cu trepte (fără DOM) |
| `realizari-ui.js` | Fila Progres → Realizări, cardul de pe Acasă, sărbătorirea de la finalul antrenamentului |
| `progres.js` | Ecranul Progres → Grafice: afișarea statisticilor (perioadă, rezumat, evoluție, grupe, exercițiu, forță, recorduri) |
| `istoric.js` | Istoricul sesiunilor, editare și ștergere |
| `biblioteca.js` | Ecranul Exerciții: listă, filtre, detalii, formular, reîncadrarea grupei vechi, selectorul rapid, rutine |
| `nutritie.js` | Ecranul Nutriție: rețete și alimente (listă, filtre, detalii, editor, favorite, poza rețetei) |
| `nutritie-analiza-ui.js` | Progres → Nutriție: perioade (7/30/90/personalizat), grafice și cardurile analizei |
| `nutritie-cumparaturi-ui.js` | Nutriție → Listă: perioade (azi/mâine/restul săptămânii/săptămâna viitoare), bife, scoatere cu anulare, cantități modificate, articole proprii, export/copiere |
| `nutritie-saptamana-ui.js` | Nutriție → Săptămâna: cele 7 zile, totaluri, generarea săptămânii/zilei, copieri, săptămâni salvate |
| `nutritie-zi-ui.js` | Nutriție → Ziua mea: sumarul zilei, cele 5 mese, stările, adăugarea rețetelor, dialogul țintelor |
| `backup.js` | Export, restaurare, copii automate, stare stocare, ștergerea datelor |
| `acasa.js` | Ecranul Acasă (panoul): doar afișare; calculele sunt în `analiza.js` |
| `main.js` | Navigarea și pornirea aplicației (se încarcă ultimul) |
| `sw.js` | Service worker: întâi cache pentru fișierele cu versiune, pagina stale-while-revalidate, cache-uri separate pentru ilustrații și fotografii |
| `incarcare.js` | Încărcarea la cerere a modulelor de nutriție și scanare |

Regula: fișierele definesc funcții; singurul cod care rulează la încărcare este în `main.js`
(prin funcțiile `init…()` ale fiecărui modul).

## Date

Baza `jurnal-antrenament`, versiunea 9:

- `sesiuni` `{ id, data: 'AAAA-LL-ZZ', inceput, sfarsit, grupe[], exercitii: [{ nume, serii: [{ kg, repetari }] }] }`
  Din etapa 3 (`versiune: 2`), opțional: `durataActivaMs`, `pauze[{start, sfarsit}]`, `nota`, `serii` (nr. serii de lucru),
  `volum`; pe exercițiu `tip` ('corp' | 'timp' | 'distanta'; lipsă = greutate), `nota`, `superset` ('A', 'B'…);
  pe serie `tip` ('incalzire' | 'drop' | 'esec'; lipsă = normală), `durataSec`, `distantaM`.
- `exercitii` (cheie: `nume`) — pentru un exercițiu din catalog doar ce ai schimbat `{ nume, grupa?, tip?, favorit?, nota? }`;
  pentru unul propriu tot: `{ nume, grupa, secundari[], echipament, categorie, nivel, tip, instructiuni, favorit, nota, creat }`.
  Înregistrările care diferă doar prin litere mari/mici se unesc la citire (prima are prioritate).
- `masuratori` `{ id, data, tip, valoare, creat }`
- `rutine` `{ id, nume, grupe[], exercitii[], creat }`
- `ciorna` (cheia `curenta`) — antrenamentul în curs
- `instantanee` (v4) `{ id, creat, motiv, continut }` — ultimele 5 copii automate
- `meta` (v4) — ex. `ultimaCopieAutomata`
- `cos` (v6) „Șterse recent": `{ id, tip (store-ul de origine), inregistrare, sters (ms), eticheta }`, 30 de zile; nu intră în backup
- `poze` (v5) `{ id, data, unghi: 'fata' | 'lateral' | 'spate', imagine: Blob JPEG (max. 1280 px), latime, inaltime, creat }`
- Setări noi (etapa 6, în localStorage și în backup): `inaltimeCm`, `obiectiv: { tinta, start, dela }`.
- `alimente` (v7, nutriție) — alimentele tale, cheie text `u-…`: `{ id, nume, cat, kcal, proteine, carbohidrati, grasimi, fibre (la 100 g), alergeni[], urme[], animal, aspect, culoare, buc?, creat, modificat }`
- `retete` (v7) — rețetele tale, cheie text `u-…`: `{ id, nume, masa, descriere, timp, portii, dificultate, vas, etichete[] (doar meal-prep, buget), ingrediente: [[idAliment, grame pentru toată rețeta]], pasi[], sursa? (rețeta duplicată), creat, modificat }`
- `pozeRetete` (v7) — poza ta pentru o rețetă (din bibliotecă sau proprie): `{ id (= id-ul rețetei), imagine: Blob JPEG (max. 1024 px), latime, inaltime, creat }`
- Setare nouă: `retetePreferate` — id-urile rețetelor favorite.
- `zileNutritie` (v8) — mesele unei zile, cheie `data` ('AAAA-LL-ZZ'): `{ data, mese: [{ id, masa, idReteta, nume, portii, valoriPortie{kcal, proteine, carbohidrati, grasimi, fibre}, stare: 'neinceput' | 'partial' | 'complet', portiiMancate?, adaugat, modificat }], modificat }`
- Intrările unei zile au din etapa 4, opțional: `ingredientePortie [[idAliment, grame pe porție]]`, `timp`, `blocat`, `ajustat`.
- `planuriNutritie` (v9) — planurile de mese salvate, cheie text `u-…`: `{ id, nume, favorit, mese: [{ masa, idReteta, nume, portii, valoriPortie, ingredientePortie?, timp? }], creat, modificat }`. Ștergerea trece prin „Șterse recent”.
  Din etapa 8, un plan de săptămână: `{ id, nume, favorit, tip: 'saptamana', zile: [7 × mese (luni–duminică)], creat, modificat }`.
- Setare nouă (etapa 5): `preferinteNutritie { dieta[], alergii[], stil[], excluse[] (id-uri de alimente), preferate[], timpMaxim }`.
- Setări noi (etapa 3 nutriție): `tinteNutritie { kcal, proteine?, carbohidrati?, grasimi?, fibre?, estimat? }`, `anNastere`, `sex` ('m' | 'f'), `activitate`, `scopNutritie`.
- Alimentele și rețetele din bibliotecă nu stau în bază: sunt fișiere ale aplicației (se actualizează odată cu ea).
  Id-urile lor nu încep cu `u-`, deci nu se pot amesteca cu ale tale.

### Reguli de compatibilitate

1. Actualizarea schemei doar **adaugă** stores. Nu rescrie și nu șterge înregistrări.
2. Câmpurile noi sunt opționale; lipsa lor are o valoare implicită la citire.
3. Înregistrările ilizibile sunt ignorate la afișare, dar rămân în bază și în backup.
4. Câmpurile necunoscute se păstrează la import (un backup dintr-o versiune viitoare a unei înregistrări nu pierde date).

## Backup

Format v3: `{ aplicatie, versiune: 3, schema, exportat, setari, sesiuni, exercitii, masuratori, rutine, poze?, alimente?, retete?, pozeRetete?, zileNutritie?, planuriNutritie? }`.
Nutriția (alimente, rețete, pozele rețetelor) e opțională în fișier: un backup fără ea (ex. făcut înainte de modulul de nutriție)
nu atinge nutriția de pe telefon; o versiune mai veche a aplicației o ignoră. Pozele rețetelor urmează regula pozelor de progres.
Pozele (etapa 6) sunt în fișier ca data-URL JPEG; o versiune mai veche a aplicației le ignoră. Copia automată săptămânală
nu include pozele; copia dinainte de restaurare le include doar dacă backupul restaurat are poze. Un backup fără poze
nu atinge pozele de pe telefon.
Se pot importa și backupurile v1/v2. La restaurare:

1. fișierul e validat și curățat (`valideazaBackup`);
2. utilizatorul vede ce conține și câte înregistrări sunt deteriorate;
3. se face obligatoriu o copie automată a datelor actuale (dacă nu reușește, restaurarea se oprește);
4. înlocuirea se face într-o singură tranzacție: ori reușește toată, ori nu se schimbă nimic.

## Reguli de calcul

- **Serie validă**: are repetări, secunde sau metri > 0. **Serie de lucru**: validă și nu e încălzire.
- **Încălzirea** nu contează nicăieri în statistici: recorduri, număr de serii, serii pe grupă, sugestii și (din etapa 5) volum.
  Seriile drop și cele până la eșec sunt serii de lucru obișnuite (fiecare cu greutatea ei, deci fără volum dublat).
- **1RM estimat** (Epley): `kg × (1 + repetări / 30)`. Mai puțin precis peste 10–12 repetări.
- **Volum** (din etapa 5): adunat pe seriile de lucru cu repetări.
  - greutate: `kg × repetări`;
  - greutatea corpului: `(greutatea corporală la data sesiunii + kg în plus) × repetări`. Greutatea corporală =
    ultima cântărire din Corp din ziua aceea sau dinainte; dacă nu există, prima de după; fără cântăriri, 0.
    Tipul exercițiului: cel salvat în sesiune (din etapa 3; lipsa = greutate), iar la sesiunile mai vechi cel din bibliotecă;
  - seriile pe timp sau distanță: 0 (au recordurile lor: timp, distanță).
  - Câmpul `volum` salvat în sesiuni e doar informativ; afișarea recalculează mereu din serii (după regulile de acum).
- **Același exercițiu de două ori** într-o sesiune se unește la calcul (o singură sesiune, toate seriile).
- Toate statisticile se calculează din sesiunile salvate la fiecare afișare: editarea sau ștergerea unei sesiuni
  le actualizează imediat. Antrenamentul în curs (ciorna) nu intră. Unitatea e mereu kg.

## Siguranța datelor (etapa 8)

- **Ștergerea nu e definitivă**: antrenamentele, măsurătorile, pozele și rutinele șterse se mută (în aceeași tranzacție)
  în store-ul `cos`. Mesajul de după ștergere are „Anulează"; Setări → Șterse recent le arată cu zilele rămase,
  cu restaurare și ștergere definitivă (cu confirmare). La pornire se șterg definitiv cele mai vechi de 30 de zile.
  Restaurarea păstrează id-ul original, iar dacă e ocupat (după o restaurare de backup) primește unul nou.
  „Șterge toate datele" golește și coșul. Coșul nu intră în backup.
- **Backup**: exportul trimite fișierul prin meniul de partajare al telefonului (Fișiere, Drive, e-mail) când există
  (`navigator.share` cu fișiere, ecran tactil), altfel îl descarcă. Anularea partajării nu se numără ca backup.
  Pe Acasă apare un memento dacă ai cel puțin 3 antrenamente și nu ai exportat niciodată sau de 14+ zile.
- **CSV** (Excel / Google Sheets): antrenamentele câte un rând pe serie validă (data, nr. antrenamentului, exercițiu,
  grupă, nr. seriei, tip, kg, repetări, secunde, metri, volumul aplicației, supraset, notă) și măsurătorile cu unitate.
  Separator „;", virgulă zecimală, UTF-8 cu BOM. CSV-ul nu se poate restaura; pentru asta e backupul JSON.
- **Verifică datele**: numără înregistrările din fiecare store și pe cele care se pot afișa. Cele deteriorate nu se
  șterg niciodată automat: rămân în bază și intră în backup (validarea de la restaurare le ignoră).
- **Două file**: un `BroadcastChannel` anunță celelalte file; ambele arată o avertizare (antrenamentul în curs e salvat
  de fiecare filă și s-ar putea suprascrie).
- **Spațiu plin** (`QuotaExceededError`): mesaj explicit; antrenamentul în curs rămâne deschis.
- Stocarea: se cere stocare persistentă; pe iPhone, în Safari (nu de pe ecranul principal), se arată sfatul de a instala aplicația.

## Realizări (etapa 7)

- Nimic nu se ține separat: nivelul, seriile și insignele se calculează din antrenamentele, cântăririle, măsurătorile
  și pozele salvate. Editarea sau ștergerea unui antrenament le recalculează (o insignă se poate bloca din nou).
- **Nivel**: după numărul de antrenamente încheiate; nivelul N+1 începe la `PRAGURI_NIVEL[N]`
  (0, 1, 5, 10, 20, 35, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000).
- **Obiectivul săptămânal** (`setari.obiectivSaptamanal`, 1–7, implicit 3): antrenamente luni–duminică. Seria = săptămâni
  consecutive cu obiectivul atins; săptămâna în curs intră când e atins și nu rupe seria până nu se termină.
  Schimbarea obiectivului se aplică și retroactiv (seriile se recalculează cu noul obiectiv).
- **Insigne** (familii cu trepte bronz → argint → aur → platină): o treaptă se deblochează la data antrenamentului
  (sau a cântăririi, pozei) la care valoarea a ajuns la prag. Valorile: antrenamente; săptămâni consecutive cu cel puțin
  un antrenament; săptămâni consecutive cu obiectivul atins; tone (volumul din etapa 5); ore active; recorduri noi
  (`recorduriNoi`); exerciții diferite; săptămâni cu toate cele 6 zone (piept, spate, umeri, brațe, picioare, abdomen);
  forța = cel mai bun 1RM estimat / greutatea corporală la data sesiunii (împins, genuflexiuni, îndreptări);
  repetări într-o serie de tracțiuni; zile cu cântărire; zile cu ≥ 5 măsurători; zile cu poze; greutatea țintă
  (media pe 7 zile ajunge la țintă, după data setării).
- La salvarea unui antrenament, realizările de dinainte se compară cu cele de după: insignele noi apar într-un dialog,
  iar obiectivul atins și nivelul nou ca mesaje.

## Corp (etapa 6)

- **Tipuri standard** cu unități: greutate (kg), grăsime corporală (%), gât, umeri, piept, talie, șolduri, braț, antebraț,
  coapsă, gambă (cm). Tipurile scrise de tine rămân, fără unitate. La salvare, tipul se potrivește cu unul existent
  fără să conteze literele mari/mici sau diacriticele; valorile neplauzibile (ex. talie 8,8 cm) sunt refuzate.
- **Valoarea zilei** = media înregistrărilor din ziua aceea. **Media pe 7 zile** (graficul) = media cântăririlor din ultimele
  7 zile până la fiecare cântărire. Tendința (kg/săpt.) și media de 7 zile din plăcuțe sunt cele de dinainte (`tendintaGreutate`).
- **IMC** = kg / (m²), din media pe 7 zile; categorii OMS (< 18,5 / < 25 / < 30 / ≥ 30). Nu ține cont de masa musculară.
- **Obiectiv**: pornește de la media pe 7 zile din ziua setării. Progres = cât ai mers spre țintă / distanța totală (0–100%).
  Estimarea = (țintă − acum) / tendință, doar dacă tendința merge spre țintă cu cel puțin 0,05 kg/săpt. și durează max. 2 ani.
- **Comparare**: valorile din cele două date; greutatea din cântărirea cea mai apropiată (max. 3 zile).
- **Poze**: micșorate în browser la cel mult 1280 px, JPEG calitate 0,82 (de obicei 100–300 KB).

## Statistici avansate (etapa 5)

- **Perioade**: 4 săptămâni (28 de zile), 3 luni (91), 6 luni (182), 1 an (365), Tot (de la primul antrenament), toate
  până azi inclusiv. **Comparația** se face cu perioada de aceeași lungime de dinainte, doar dacă ai antrenamente înainte.
- **Rezumat**: antrenamente, serii de lucru, volum, timp activ (durata activă salvată, altfel sfârșit − început),
  antrenamente pe săptămână = antrenamente / (zile / 7), recorduri noi (aceleași reguli ca insigna din antrenament).
- **Evoluție**: săptămâni (de luni) sau luni calendaristice, continue (și cele fără antrenament); volum, serii,
  antrenamente sau timp. Media = totalul / numărul de săptămâni sau luni din perioadă.
- **Grupe musculare**: serii de lucru pe grupa principală a exercițiului (din bibliotecă), procent din total.
- **Progres pe exercițiu**, un punct pe sesiune: 1RM estimat (cea mai bună serie), greutate maximă, volum,
  repetări maxime (sau timp / distanță). Schimbarea = ultima sesiune față de prima din perioadă.
- **Cea mai mare greutate pe număr de repetări**: pentru N = 1, 3, 5, 8, 10, 12, greutatea maximă ridicată de cel puțin N ori.
- **Forță pe exercițiile principale**: exercițiile cu greutate făcute cel mai des în perioadă (max. 6), 1RM estimat
  la prima și la ultima sesiune din perioadă, plus recordul absolut.
- **Recorduri personale**: pentru fiecare exercițiu, 1RM estimat și greutatea maximă (sau repetări / timp / distanță),
  cele mai recente întâi.
- Teste: `tests/statistici.test.js` (valori calculate de mână).
- **Recorduri**: greutate maximă, 1RM estimat, repetări (corp fără lest), timp (exerciții pe timp), distanță.
- **Durata**: durata activă = de la început la final, minus pauzele antrenamentului.

## Antrenamentul în curs (etapa 3)

- Se salvează doar seriile **bifate ✓**. Bifarea unei serii goale o completează cu valorile de data trecută.
- Ciorna (`versiune: 2`) păstrează și bifele, notițele, pauzele și momentul ultimei modificări.
  Ciornele vechi (fără versiune): seriile completate se consideră bifate, ca înainte.
- După 3 ore fără activitate, la pornire se întreabă: Continuă (intervalul nu se numără), Salvează (se încheie la ultima activitate) sau Renunță.
- Pauza automată după o serie bifată (setare); într-un superset pornește doar după ultimul exercițiu din grup.

## Biblioteca (etapa 4)

- **11 grupe**: Piept, Spate, Umeri, Biceps, Triceps, Antebrațe, Cvadricepși, Femurali, Fese, Gambe, Abdomen.
  Cele 19 exerciții „Picioare" din catalog au fost împărțite (14 Cvadricepși, 5 Femurali). Exercițiile proprii cu
  grupa veche „Picioare" o păstrează până o alegi tu în Exerciții; istoricul nu se rescrie (grupa se citește din bibliotecă).
- **Categorie** (Compus/Izolare) pusă manual pentru toate cele 118 exerciții.
- **Mușchi secundari** = mușchii exercițiului minus cei ai grupei principale.
- **Alternative**: aceeași grupă; scor = mușchi secundari comuni (×2) + aceeași categorie (3) + același tip (1)
  + alt echipament (1) − diferența de dificultate.
- **Redenumirea** unui exercițiu propriu schimbă numele în bibliotecă, istoric și rutine într-o singură tranzacție,
  după o copie automată de siguranță; ștergerea îl scoate doar din bibliotecă (istoricul rămâne).

## Ilustrațiile exercițiilor

- Fiecare exercițiu are două fișiere SVG proprii în `ilustratii/`: `<nume>.svg` (poziția de start și cea finală,
  cu săgeata mișcării, raport 16:10) pentru detalii și `<nume>-mini.svg` (o poziție, raport 46:54) pentru liste.
  Numele fișierului = numele exercițiului fără diacritice, cu cratime (`numeFisierIlustratie` din figuri.js).
- Exercițiile create de tine primesc desenul grupei (`ilustratii/grupa-<grupa>…`); fără grupă, iconița generică.
- Fișierele sunt **generate**, nu desenate de mână: `node tools/ilustratii/genereaza.js` (fără dependențe).
  - `geom.js`, `pictura.js`: geometrie, degradeuri refolosite, forme cu `<use>` (fișiere mici).
  - `corp.js`: corpul anatomic în vedere laterală și frontală (din față / din spate), pozat prin unghiuri de articulații;
    mușchii sunt definiți relativ la profilul fiecărui segment și au zonele din aplicație.
  - `baza.js`: cinematică inversă (mâna/glezna la un punct dat); `scena.js`, `echipament.js`: bănci, bare, gantere, scripeți, aparate.
  - `exercitii/*.js`: pozițiile fiecărui exercițiu; `exercitii/grupe.js`: desenele implicite pe grupe.
  - `--grupa Piept --iesire <dosar> --revizie` scrie o pagină de verificare cu toate desenele unei grupe.
- Culori: mușchii principali verde-lămâie, cei secundari verde stins, restul gri. Mușchii evidențiați vin din datele
  exercițiului (aceleași reguli ca în catalog); singura corecție e la aparatul pentru adductori (adductorii principali).
- Service workerul salvează toate miniaturile la instalare (lista în `ilustratii/lista.json`), iar ilustrațiile
  (care au versiunea în adresă) se servesc întâi din copia locală. După ce schimbi pozițiile, rulează generatorul
  și mărește versiunea aplicației.
- `tests/figuri.test.js`: fiecare exercițiu are ambele fișiere, valide, cu mușchiul principal vizibil; desene diferite
  pentru exerciții diferite; fișierele din dosar sunt identice cu ce produce generatorul acum.

## Panoul Acasă

- Se deschide la pornire; dacă e un antrenament în curs, aplicația pornește direct pe Antrenament.
- **Serie** = săptămâni consecutive cu cel puțin un antrenament. Săptămâna curentă fără antrenament nu rupe seria.
- **Recorduri recente** = recordurile din ultimele 30 de zile, obținute reluând istoricul sesiune cu sesiune
  (aceleași reguli ca insigna PR din timpul antrenamentului). Fără recorduri recente: cele mai mari 1RM estimate.
- **Următorul antrenament** = rutina făcută cel mai demult (o rutină contează ca făcută într-o sesiune
  cu cel puțin jumătate din exercițiile ei); fără rutine, cele 3 grupe lucrate cel mai demult.
- **Grupe musculare** = serii complete pe grupa principală, în ultimele 7 sau 30 de zile.

## Teste

```
node --test tests/*.test.js
```

## La fiecare publicare

Versiunea apare în trei locuri și trebuie să fie aceeași (ex. `11` → `12`):

1. `sw.js` — `const VERSIUNE = '11'` (și orice fișier nou adăugat în `FISIERE_VERSIONATE`);
2. `index.html` — `data-versiune="11"` pe `<body>` și `?v=11` la `styles.css` și la fiecare script;
3. `styles.css` — `--versiune-css: "11"`.

De ce: GitHub Pages lasă browserul să păstreze fișierele 10 minute. Fără versiune în adresă,
telefonul putea combina pagina nouă cu foaia de stil veche (iconițe negre, pline).
Dacă totuși se întâmplă, `main.js` observă diferența, golește cache-ul și reîncarcă o dată.

Iconițele SVG au atributele de desen (`fill="none"`, `stroke="currentColor"`, dimensiuni) direct pe element,
nu doar în CSS, ca să rămână corecte chiar fără foaia de stil.

## Nutriție — reguli de calcul

- **Sursa**: USDA National Nutrient Database for Standard Reference, Release 28 (domeniu public). Fiecare aliment
  din bibliotecă păstrează codul NDB și descrierea din sursă. Câteva produse românești sunt aproximate cu cel mai apropiat
  aliment USDA (telemea = feta, cașcaval = gouda, brânză de vaci = cottage 2%); aproximarea e scrisă la aliment și în rețetă.
- **Carbohidrați** = totali, „prin diferență”, ca în sursă (includ fibrele).
- **Valorile unei rețete** = Σ (grame × valoarea la 100 g / 100) pentru fiecare ingredient; **pe porție** = total / porții.
  Nimic nu e scris de mână. Cantitățile sunt ale ingredientelor crude/uscate (orez, paste, linte), cum se cântăresc.
- Un ingredient care nu mai există (aliment propriu șters) nu se ghicește: e exclus din valori și semnalat.
  Un aliment propriu folosit într-o rețetă proprie nu se poate șterge.
- **Distribuția energiei**: proteine×4, carbohidrați×4, grăsimi×9, raportate la suma lor (procentele dau 100).
- **Etichete calculate** (pe porție): Bogat în proteine ≥25% din energie și ≥20 g (≥12 g la gustări);
  Puține calorii ≤400 kcal (≤200 la gustări); Bogat în carbohidrați ≥55%; Sărac în carbohidrați ≤20%;
  Echilibrat P 15–35%, C 35–55%, G 20–35%; Vegetarian fără carne/pește; Vegan fără nicio origine animală (inclusiv miere);
  Fără gluten / Fără lactate: niciun ingredient care conține sau „poate conține” glutenul/laptele; Rapid ≤15 minute.
  Dacă lipsește un ingredient, etichetele de dietă și alergeni nu se acordă. **Declarate** de autor: Meal prep, Buget redus.
- **Alergeni**: cei 14 din Regulamentul UE 1169/2011, pe fiecare aliment („conține” și „poate conține”).
  Ovăzul obișnuit e tratat ca având gluten.
- Valorile sunt estimări, nu recomandări medicale.

### Calculatorul zilei (etapa 3)

- **Planificat** = toate rețetele puse în zi (valori pe porție × porții), indiferent de stare.
- **Mâncat** = doar ce marchezi: „Mâncată” = toate porțiile, „Parțial” = porțiile scrise de tine (0 < x < planificat),
  „Neîncepută” = 0. Nicio masă nu se marchează automat.
- Valorile pe porție (și numele) se **copiază în zi la adăugare**: editarea sau ștergerea rețetei nu schimbă zilele notate.
- **Rămas** = ținta − mâncat (negativ = peste țintă). Doar caloriile sunt obligatorii ca țintă; macro fără țintă arată doar mâncat/plan.
- **Estimarea țintelor** (orientativă): metabolism bazal Mifflin-St Jeor (10·kg + 6,25·cm − 5·ani + 5 / −161),
  × factor de activitate (1,2 / 1,375 / 1,55 / 1,725 / 1,9), ajustat pe obiectiv (masă +10%, slăbire −20%, menținere 0),
  fără să coboare sub metabolismul bazal la slăbire și sub 1500 kcal (bărbați) / 1200 kcal (femei).
  Proteine 2,0 / 1,8 / 2,2 g/kg (din etapa 7; setabile); grăsimi 25% din calorii (minim 0,6 g/kg); fibre 14 g la 1000 kcal;
  restul carbohidrați, cel mult 6 g/kg (ce depășește trece jumătate la proteine, jumătate la grăsimi, grăsimi ≤ 35%) —
  `impartireMacronutrienti()`, aceeași și la necesarul adaptiv.
  Greutatea = media pe 7 zile din Corp; înălțimea din Corp; vârsta din anul nașterii. Toate țintele se pot edita manual.


### Generatorul aleatoriu (etapa 4)

- „Generează planul” alege câte o rețetă la întâmplare pentru fiecare din cele 5 mese (din bibliotecă și rețetele tale,
  după masa rețetei). Nicio rețetă nu se repetă în zi. Favoritele au șanse duble.
- Se înlocuiesc doar intrările **neîncepute și neblocate**. O masă care are o intrare blocată sau începută
  rămâne întreagă (nu primește o rețetă în plus). Generarea și încărcarea unui plan se pot anula imediat.
- „Altă rețetă” schimbă o singură intrare (aceeași masă, aceleași porții, rețetă care nu e deja în zi); restul nu se atinge.
- Ajustarea cantităților se face pe intrarea din zi (grame pe porție), nu pe rețetă; valorile se recalculează
  din ingrediente. Intrările mâncate sau parțiale nu se mai modifică (porții, cantități).
- Un plan salvat păstrează rețetele, porțiile și cantitățile ajustate, fără stări și blocări; la încărcare se aplică
  aceeași regulă ca la generare.

### Generarea inteligentă (etapa 5)

- **Filtre stricte** (nu se relaxează niciodată): alergiile declarate — rețeta e scoasă dacă un ingredient *conține sau poate
  conține* alergenul; ingredientele excluse; dieta (vegetarian, vegan, fără gluten, fără lactate); timpul maxim.
  Rețetele cu un ingredient șters se scot (nu putem garanta ce conțin). Se aplică și la „Altă rețetă”.
  La adăugarea manuală nu blocăm, dar afișăm un avertisment (roșu pentru alergii).
- **Preferințe** (pot fi încălcate): bogat în proteine, puține calorii, buget, rapid, meal prep, alimente preferate,
  rețete favorite. Rețetele din ultimele 2 zile sunt penalizate, nu interzise (raportul spune când s-au repetat).
- **Optimizare**: pentru fiecare masă de generat se alege rețeta și porția (0,5–2, din sfert în sfert) minimizând un scor pe
  toată ziua: abaterea relativă a caloriilor (la slăbire depășirea cântărește dublu, la masă lipsa ×1,5), proteinele
  sub țintă (puternic), peste țintă cu mai mult de 4% (slab), carbohidrații și grăsimile, împărțirea caloriilor pe mese
  (mic dejun 25%, gustări 10%, prânz 30%, cină 25%) și porțiile departe de 1; preferințele scad scorul.
  24 de porniri aleatorii + îmbunătățire masă cu masă; se alege la întâmplare unul dintre planurile aproape la fel de bune.
  Mesele blocate sau începute rămân și intră în totaluri.
- **Raport**: totalurile față de ținte, „în țintă” la calorii ±10%, proteine ±10 g, carbohidrați ±15 g, grăsimi ±10 g,
  plus explicații: mese fără rețete compatibile (cu motivele excluderii), puține rețete disponibile, repetări, ținte ratate.
- Fără ținte setate: rețete alese după filtre și preferințe, câte o porție.

### Înlocuirea inteligentă (etapa 6)

- Butonul **Înlocuiește** apare doar pe mesele neîncepute și neblocate („Altă rețetă” rămâne alegerea la întâmplare).
- Alternativele: rețete care respectă filtrele stricte (etapa 5), nu sunt deja în zi și nu sunt rețeta înlocuită;
  întâi din aceeași masă (opțional și din celelalte mese, cu o penalizare de rang de 15).
- Pentru fiecare se alege porția (0,5–2) cu valorile cele mai apropiate de masa înlocuită (porțiile × valorile ei).
- **Asemănarea** (0–100): 100 − 25 × RMS ponderat al abaterilor raportate la toleranțe (calorii ±10%, min. 20 kcal;
  proteine ±10 g; carbohidrați ±15 g; grăsimi ±10 g; ponderi 1,5 / 1,2 / 1 / 1). 75 = fiecare valoare la limita toleranței.
- „Se potrivește” = toate patru în toleranță. Dacă nicio rețetă nu se potrivește, mesajul spune asta direct și arată
  cel mult 3 cele mai apropiate (asemănare ≥ 40), marcate ca neechivalente.
- La alegere poți ajusta porția (din sfert în sfert) cu comparația actualizată; înlocuirea păstrează celelalte mese,
  refuză o masă care între timp a fost blocată sau începută și se poate anula imediat.

### Nutriția pe Acasă (etapa 7)

- Un singur card, „Nutriție azi”, după cardul principal. Nu apare dacă nu ai ținte și nici mese azi (panoul rămâne curat).
- Arată: kcal rămase (sau peste țintă), bara mâncat/planificat, țintă / planificat / mâncat, proteine, carbohidrați,
  grăsimi, fibre (mâncat/țintă, cu planificatul în gri) și cele 5 mese cu rețeta, caloriile și starea.
- Bifa de pe Acasă comută doar între „Neîncepută” și „Mâncată” (o masă cu o singură rețetă); parțialul și mesele cu mai
  multe rețete se notează în Nutriție (butonul duce acolo). „Deschide” duce la Nutriție → Ziua mea, pe ziua de azi.
- Acasă se redesenează la fiecare deschidere, din ziua salvată, deci reflectă imediat generarea, înlocuirea și marcarea.

### Planificatorul săptămânal (etapa 8)

- Fila **Săptămâna** arată luni–duminică (săptămâna zilei din „Ziua mea”), cu navigare între săptămâni.
- **Zilele trecute nu se modifică**: nu se generează, nu primesc copii și nu primesc săptămâni încărcate.
- **Generarea săptămânii** (sau a unei zile): fiecare zi e optimizată ca în etapa 5, pe rând. Repetările: rețetele din
  cele 2 zile dinainte (inclusiv cele tocmai generate și cele 2 zile dinaintea săptămânii) au penalizare 4, iar fiecare
  folosire anterioară în săptămână adaugă 1,5. Mesele blocate sau începute rămân și contează la repetări.
- **Totaluri**: suma pe săptămână, media pe zilele cu mese (comparată cu țintele, aceleași toleranțe ca la zi), mâncat,
  numărul de rețete diferite și repetate.
- **Copieri**: o masă în orice zi viitoare (din săptămâna afișată și cea următoare; se adaugă, ca neîncepută și neblocată),
  o zi întreagă (ca la încărcarea unui plan: înlocuiește doar mesele neîncepute și neblocate), săptămâna trecută peste cea afișată.
- **Săptămâni salvate** (favorite opțional) se încarcă în săptămâna afișată, zi cu zi, după aceeași regulă.
- Toate operațiile pe mai multe zile se pot anula imediat (zilele se rescriu cum erau).
- Acțiunile pe o masă (înlocuire, altă rețetă, blocare) folosesc funcțiile din „Ziua mea”, pe ziua respectivă.

### Analiza nutriției (etapa 9)

- Fila **Progres → Nutriție** (și butonul cu grafic din Nutriție → Ziua mea). Perioade: 7, 30, 90 de zile (până azi)
  sau personalizat (două date; viitorul nu intră). Perioada și nutrientul graficului se rețin (localStorage).
- Sursa: zilele salvate, cu valorile copiate la adăugare — istoricul nu se schimbă dacă rețeta e editată sau ștearsă.
- **Mâncat** = doar ce e marcat; mediile de mâncat se fac pe zilele cu ceva notat (o zi fără notări e „necunoscută”, nu 0).
  Mediile de planificat se fac pe zilele cu plan. Planificat vs mâncat: doar zilele care au ambele.
- **Obiective**: zi în țintă = mâncat în ±10% din ținta de calorii; proteine atinse = mâncat ≥ țintă − 10 g.
- **Consecvență**: zile notate / zile din perioadă; mese mâncate complet / mese planificate; seria de zile notate
  (azi nenotat nu o întrerupe) și cea mai lungă serie.
- Grafice: pe zile (mâncat, planificatul în spate, linia țintei; calorii sau oricare macro), medii pe săptămână
  (luni–duminică), procentul zilelor în țintă pe săptămâni. Medii pe lună în listă.
- `deseneazaBare` acceptă acum `umbra` pe bară și `referinta` (linie punctată), fără să schimbe graficele existente.

## Lista de cumpărături (etapa 10)

- Lista **nu se salvează gata făcută**: la fiecare afișare se reconstruiește din zilele din `zileNutritie`, deci urmează orice schimbare a planului (înlocuire, porții, ingrediente ajustate, mese generate).
- Intră doar mesele **neîncepute**; cele mâncate sau începute sunt numărate separat și semnalate. Mesele fără ingrediente cunoscute (rețetă ștearsă) sunt semnalate, nu ghicite.
- Store-ul `listeCumparaturi` (DB v10, cheie `de_pana`) ține doar ce ai făcut tu pe lista unui interval: `cumparate`, `eliminate` (pe id de aliment), `cantitati` ({grame, laPlan} — dacă planul cere acum altă cantitate decât la momentul editării, apare „planul cere acum …”), `personalizate` (articole proprii). Intră în backup/restaurare.
- Cantitățile din plan sunt grame de ingrediente crude, rotunjite în sus (5 g / 10 g / 50 g); alimentele cu bucăți arată și numărul de bucăți. Cantitatea scrisă de tine se afișează exact.

## Siguranța datelor și verificarea finală (etapa 11)

- **Migrări:** `onupgradeneeded` doar creează store-uri lipsă; nu șterge și nu rescrie nimic. Verificat în browser pornind de la o bază v5 (fără nutriție) cu antrenamente, măsurători și favorite: după deschidere baza e v10 și datele sunt neschimbate.
- **Backup ↔ restaurare:** backupul conține toate store-urile de date (inclusiv nutriția) și setările din localStorage (ținte, profil, preferințe, rețete favorite). Restaurarea face întâi o copie automată, apoi înlocuiește **doar părțile prezente în backup**; un backup vechi, fără nutriție, lasă nutriția neatinsă, iar dialogul spune ce rămâne (`partiPastrate` în validare.js). Verificat dus-întors: backup → ștergere → restaurare dă exact aceleași date.
- **localStorage** rămâne doar pentru setări (mici, citite sincron la pornire); tot ce crește în timp e în IndexedDB.
- **Offline:** codul aplicației e salvat la instalare. Fotografiile rețetelor se salvează pe măsură ce le vezi, în cache-ul separat `jurnal-foto-retete`, care **nu** se șterge la actualizare (adresa are ca versiune id-ul fotografiei, nu versiunea aplicației). Pozele tale de rețete sunt în IndexedDB.
- **Ecrane înguste:** în Nutriție și în dialoguri, etichetele lungi ale butoanelor trec pe două rânduri, rândurile de butoane se împart pe mai multe linii, iar butoanele-iconiță nu se micșorează. Verificat automat la 320, 360, 390, 768 și 1280 px (depășiri, text tăiat, butoane fără nume, zone de atingere).

## Gym App 3.0 — Faza 1: GYM MODE și MEAL PREP

- **Un singur produs, două moduri.** Același cont local, aceleași date (IndexedDB + setări); diferă tema, navigarea și ecranul Acasă.
- **`tema.js`** (în `<head>`, înaintea paginii): `MODURI`, `ECRANE_MOD` (ce ecran aparține cărui mod), `aplicaTema()` pune `data-mod` pe `<html>` și culoarea barei browserului, `schimbaMod()` schimbă tema + navigarea + ecranul (ultimul ecran al modului, doar dacă îi aparține), `asiguraModulEcranului()` schimbă modul când o legătură deschide un ecran din celălalt mod (ex. antrenamentul în curs la pornire).
- **Modul ales** = `setari.mod` ('gym' | 'mealprep'), validat în `curataSetari`, inclus în backup; mai târziu se poate lega de cont.
- **Tokeni de design.** `:root` = GYM MODE (valorile vechi, neschimbate); `[data-mod="mealprep"]` redefinește tokenii (paleta caldă). Culorile care erau scrise direct în CSS trec prin tokeni (`--sticla-*`, `--urma*`, `--umbra-*`, `--voal`, `--macro-*`, `--pozitiv`…) sau prin `color-mix()` pe tokenii de stare. Graficele citesc `--g-*` (`grafice.js`: `CULORI_GRAFIC`, `redeseneazaToateGraficele()`).
- **Verificare GYM neschimbat:** `qa/gym-capturi.py` capturează conținutul tuturor ecranelor Sală înainte/după; diferențele rămase sunt pixeli de margine (antialiasing / rotunjiri `color-mix`), invizibili.
- **Navigare:** aceeași bară; butoanele au `data-mod`. GYM: Acasă · Sală · Exerciții · Progres · Corp. MEAL PREP: Acasă (`ecran-masa`) · Rețete · Planificator · Nutriție · Listă — ultimele patru deschid `ecran-nutritie` pe un grup de file (`GRUPURI_NUTRITIE`: Rețete+Alimente, Săptămâna, Ziua mea+Analiză, Lista). Analiza nutriției s-a mutat din Progres în MEAL PREP → Nutriție → Analiză.
- **Acasă MEAL PREP** (`acasa-mealprep.js`): inel de calorii + macro față de ținte (planificat vs mâncat), următoarea masă (cu „Am mâncat-o”), mesele zilei, graficul săptămânii, scurtături (Rețete, Cumpărături cu numărul real de articole rămase, Planificator, Analiză), rețete favorite sau idei cu fotografie. Fără ținte sau fără plan: stări goale cu acțiunea potrivită. Cardul „Nutriție azi” a plecat de pe Acasă din GYM MODE.

## Gym App 3.0 — Faza 2: cont, backup în cloud și sincronizare

- **Server:** Supabase (Auth + Postgres + Storage). Aplicația rămâne statică pe GitHub Pages. Configurarea: `supabase/CONFIGURARE.md`; baza: `supabase/schema.sql` (testată pe PostgreSQL 16 local cu o emulare a `auth`/`storage`: `qa/sql/`).
- **Date în cloud:** tabelul `inregistrari(user_id, colectie, cheie, date jsonb, sters, versiune, rev)`; RLS „doar ale mele” pe toate operațiile, acces explicit doar pentru `authenticated` (nimic pentru `anon`). Scrierea trece prin `salveaza_inregistrari(lot)` (security invoker): scrie doar dacă versiunea de bază e cea din cloud, altfel întoarce varianta din cloud ca „conflict”. `rev` = secvență globală: aducerea modificărilor nu depinde de ceasuri.
- **Fișiere:** spațiul privat `poze`, căi `<id cont>/<colectie>/<cheie>`; politica verifică primul dosar = contul. Pozele de progres, pozele rețetelor și copiile săptămânale (`<id cont>/copii/*.json`, ultimele 10).
- **Pe dispozitiv (DB v11):** `sincron` (harta: amprentă + versiune + baza pentru fiecare înregistrare), `conflicte`; index `uid` pe sesiuni/măsurători/rutine/poze. `uid` se calculează din conținut la prima sincronizare (aceeași înregistrare veche pe două dispozitive → același uid → fără dubluri). Meta în localStorage (`sincronCloud`: cont legat, cursor, ultima sincronizare).
- **Logica (`sincron.js`, testată în Node):** ce se trimite (amprentă diferită / ștergere), decizia pentru un rând venit din cont (aplică / combină / conflict), combinare pe câmpuri față de bază (three-way), cu reguli speciale: mesele unei zile și articolele listei pe id, bifele pe cheie, mărcile de timp „modificat” → cea mai recentă.
- **Ciclul (`cloud.js`):** uid-uri → aduce (paginat după `rev`) → trimite (loturi de 100, imaginile înainte). Rândurile venite se aplică în ACEEAȘI tranzacție IndexedDB cu citirea locală (fără pierderi la salvări simultane). Pornește după orice scriere (hook pe `transaction()` în db.js, 4 s), la revenirea internetului, la revenirea în aplicație și la 60 s. Fără internet: „offline”, modificările așteaptă.
- **Siguranță:** „Șterge toate datele” cu contul conectat deconectează întâi (nu șterge contul); restaurarea anunță că se sincronizează; prima legare face o copie locală și oferă Urcă / Combină / Doar datele din cont (cu confirmare), apoi verifică înregistrare cu înregistrare. Setările de dispozitiv (`mod`, `ecranAprins`) nu se sincronizează.
- **Biblioteca:** `vendor/supabase.js` (supabase-js 2.119.2, MIT), încărcată doar când e nevoie. Cheia din `cloud-config.js` e cea publică (`sb_publishable_…`).
- **Teste:** `tests/sincron.test.js`; `qa/qa27.py` (două+ dispozitive, server fals cu aceleași reguli), `qa/qa28.py` (stres), `qa/qa29.py` (biblioteca oficială, cereri interceptate).

## Gym App 3.0 — Faza 3: rețete românești (41 de rețete)

- **Alimente noi (13)** în `tools/nutritie/ingrediente.js`, valorile copiate automat din USDA SR28 după codul NDB (`genereaza.js`): porc tocat (10219), ceafă (10080), cârnați proaspeți de porc (07063), bacon (10123), pulpe de pui cu piele (05075), gălbenuș (01125), rădăcină de țelină (11141), zahăr (19335), zahăr pudră (19336), drojdie (18374), vin alb (14106), cimbru (02042), dafin (02004). Cele 165 existente sunt neschimbate.
- **Rețete:** `tools/nutritie/retete/romanesti.js` — fiecare rețetă își spune masa. Câmpuri noi (opționale, verificate de `retete.js`): `numeEn`, `fel`, `bucatarie`, `timpPregatire` + `timpGatire` (= `timp`), `gatit.greutateGatita` + `nota` (porția în grame, estimată), `estimari[]`, `varianta {grup, nume}` (variantele aceluiași fel au profile separate și se leagă între ele în detaliu).
- **Valorile** se calculează din cantitățile crude, ca la toate rețetele; ce e aproximat (greutatea gătită, uleiul absorbit, alcoolul evaporat, grăsimea brânzei) e scris explicit în rețetă și afișat în „Ce e estimat”.
- **Fotografii:** Wikimedia Commons (Pexels cere verificare anti-bot; nu am ocolit-o). `tools/nutritie/foto-commons.js`: fișier, autor, licență, link licență; atribuirea afișată: „Foto: autor / Wikimedia Commons · licență” (cu link la original și la licență), cum cer CC BY / CC BY-SA.
- **Aplicația:** filtrul „Românești”, căutare și după numele englezesc, detaliul arată felul, numele englezesc, timpii, porția în grame, variantele, ingredientele principale și estimările. Generatorul are o regulă nouă: o gustare nu poate fi mai mare decât prânzul sau cina din același plan.
- **Lista completă (v37):** 39 de rețete `ro-*` + iahnia de fasole și orezul cu lapte (etichetate românești) = 41. Variante: sarmale porc / porc+vită / curcan; rădăuțeană clasică / light. Alimente noi încă 10 (piept de porc, ciolan afumat — aproximat cu șuncă, rasol de vită, burtă de vită, ficat de miel, foi de plăcintă, pesmet, fasole uscată, dovleac, vișine); biblioteca are 188 de alimente și 189 de rețete.
- **Fotografii:** 26 din 41 au poză reală de pe Commons, verificată vizual (fără poze care ar induce în eroare: crud în loc de gătit, prăjit în loc de copt, altă umplutură). Restul folosesc imaginea de rezervă. Aceeași poză se poate folosi doar pentru variantele aceluiași fel (rădăuțeană clasică/light) — regulă verificată în teste.

## Gym App 3.0 — Faza 4: cafea și cafeaua zilnică (v38)

- **Date:** 4 alimente noi în `tools/nutritie/ingrediente.js` (espresso 14210, filtru 14209, instant praf 14214, decofeinizată 14201). Macro din USDA SR28 (`genereaza.js`, ca la toate); cofeina (mg/100 g: 212, 40, 3140, 1) din USDA FoodData Central (SR Legacy), cu id-ul FDC salvat în `fdc` — `genereaza.js` refuză cofeina fără sursă.
- **Logica:** `cafea.js` (testabil în Node). O cafea = fel + cantitate (ml, sau g de praf la instant) + lapte (lapte / băutură de soia, ml → g cu densitatea USDA) + zahăr (g). Valorile se calculează din alimente; dacă lipsește un aliment, nu se salvează nimic ghicit.
- **În zi:** `zi.cafele[]` (opțional; zilele vechi neschimbate). `totaluriZi` adună cafeaua: planificat = toată, mâncat = cea băută. Media săptămânii se face tot pe zilele cu mese.
- **Cafeaua zilnică:** `setari.cafeleZilnice[]` (cu valorile deja calculate) și `setari.limitaCofeina` (implicit 400 mg). `citesteZiNutritie` o pune în orice zi de la data de început, cu id determinist `cz-<id>-<data>` și fără marcaje de timp: două telefoane o adaugă identic, deci sincronizarea nu dă conflict. `completeazaCafeleZilnice()` o scrie în bază pentru zilele de până azi (max. 120), o dată pe zi și obligatoriu înainte de orice schimbare a cafelei zilnice, ca istoricul să nu se schimbe retroactiv. Câmpul `baut` lipsește la cafeaua pusă automat: băută până azi, planificată în viitor.
- **Scoasă dintr-o zi:** id-ul intră în `zi.cafeleSarite[]` și nu mai revine în ziua aceea. Sincronizare: `cafele` se combină pe id, `cafeleSarite` prin reuniune.
- **Generatorul:** cafeaua planificată în zi e tratată ca fixă; mesele completează restul țintei, iar raportul o include.
- **Cofeina:** avertizare peste limita ta pe zi și pentru o singură cafea peste 200 mg (EFSA 2015: până la 400 mg/zi și 200 mg/doză pentru adulții sănătoși; 200 mg/zi în sarcină). Informativ, nu sfat medical.
- **Interfață:** `cafea-ui.js` — cardul „Cafea” în Ziua mea, cardul „Cafea azi” pe Acasă (MEAL PREP), formularul cu variante rapide, dialogul „Cafeaua zilnică” (pornește/oprește/șterge, limita ta). GYM MODE neschimbat.

## Îmbunătățiri — Etapa 1: fiabilitate în sală (v53)

- **Timerul de odihnă** se salvează în `meta` (cheia `timerOdihna`): `{ sfarsit }` când merge sau `{ ramasMs }` când e pe pauză,
  plus `durata` și `pusDeAntrenament`. `meta` nu se sincronizează și nu declanșează sincronizarea. La pornire (după ciornă),
  `decizieTimerLaPornire` (testată): activ → continuă cu timpul calculat din ora de final; pe pauză → rămâne pe pauză;
  expirat de < 2 min → „Odihna s-a terminat.” fără sunet; mai vechi → șters în liniște. Starea se șterge la „Sari”, la final,
  la încheierea și la abandonarea antrenamentului. Notificarea folosește același `tag` (se înlocuiește, nu se dublează).
- **„Înapoi”** (`navigare.js`): rădăcina istoricului = Acasă al modului de la pornire (de acolo „Înapoi” iese din aplicație);
  fiecare ecran (cu grupul de file din Nutriție) și fiecare dialog adaugă o intrare. „Înapoi” închide dialogul de deasupra ca
  „Renunță” (`laAnulare`). Un dialog închis normal își scoate intrarea cu un `history.back()` controlat sau o lasă refolosită de
  dialogul/ecranul deschis imediat după; cât timp o navigare de-a noastră e în curs, intrările noi așteaptă în coadă. Butonul
  Acasă al modului de la pornire întoarce istoricul la rădăcină. `cloud.js` păstrează `history.state` când curăță adresa.
  Setările au „Înapoi” în antet.
- **Focus în dialoguri**: periculos → butonul de anulare; ecran tactil → titlul (fără tastatură); `cereText` → câmpul;
  desktop → primul câmp. Un dialog înlocuit de altul primește propriul `laAnulare` (nu pe al celui nou).
- **„Odihnă”** pentru timerul dintre serii în toată interfața; „Pauză antrenament” rămâne. Cheile setărilor sunt aceleași.
- `numarDe(n)` pentru „cele 20 de …”; textele cu „Cele 1 …” au variantă de singular.

## Cereale și leguminoase gătite (v54)

- 11 alimente noi, valori pentru produsul **fiert** din USDA SR28 (prin `genereaza.js`, ca toate): mămăligă (aproximată cu
  grișul de porumb galben fiert în apă, 08164), orez alb/brun fiert (20045, 20037), paste/paste integrale fierte (20121, 20125),
  quinoa (20137), cuscus (20029), bulgur (20013), hrișcă (20010), linte (16070), fasole albă (16050). Biblioteca are 203 alimente.
- Rețetele folosesc în continuare variantele crude/uscate (cum se cântărește la gătit); variantele fierte sunt pentru mesele
  fotografiate, cântărite gătite sau adăugate cu „Adaugă un aliment”. Scanarea alege automat varianta după starea din poză.

## Îmbunătățiri — Etapa 2: ecranul de antrenament (v55)

- **Antrenament în curs = ecran compact.** `antrenamentActiv()` (început sau cu exerciții) ascunde cardul mare cu statistici,
  chip-urile cu grupe și câmpul de adăugare; apare bara `#sesiune-bara` lipită sub antet (56 px: durată, serii, pauză
  antrenament, odihnă, meniul „…” cu notă / salvează ca rutină / renunță). Grupele se deduc în continuare din exerciții
  (`adaugaExercitiu` le adaugă în `stare.grupe`), deci sesiunile salvate și statisticile nu se schimbă.
- „+ Exercițiu” (la finalul listei) deschide selectorul existent; după adăugare `mergiLaExercitiuNou` închide tastatura,
  defilează la cardul nou (`scroll-margin-top` = antet + bară) și, doar pe desktop, pune focus în primul câmp.
- **Antrenament nou**: trei acțiuni — „Repetă ultimul antrenament” (dacă există istoric), „Din rutină” (rutinele tale, apoi
  șabloanele), „Antrenament gol” (selectorul). Câmpul cu nume și grupele rămân pe acest ecran.
- **Repetă** (`planRepetare` în analiza.js, testată): aceleași exerciții, aceeași ordine, același număr și tip de serii,
  același tip de exercițiu și superset; câmpuri goale, valorile de data trecută în „Anterior” și sugestia de progresie.
  Pe Acasă (Sală): cardul „Ultimul antrenament” cu „Repetă” și primele 3 rutine, ascuns cât timp un antrenament e în curs.
- Antetul (`.topbar`) și bara chiar rămân lipite acum: `overflow-x: hidden` pe html+body făcea din body un container de
  defilare și anula `position: sticky`; acum `overflow-x: clip` (unde e suportat).
- Progres fără date: butonul „Începe antrenamentul”. Vibrație de 15 ms la bifare (doar cu semnalul activ; nu pe iPhone).

## Îmbunătățiri — Etapa 3: viteză (v56)

- **Service worker**: fișierele cu `?v=` se servesc **întâi din cache** (rețeaua doar dacă lipsesc; căutate în toate
  cache-urile, ca o pagină nouă să găsească fișierele SW-ului nou aflat în așteptare). Pagina e **stale-while-revalidate**.
  Cererile spre alte domenii (Supabase, Gemini, USDA, OFF) nu sunt interceptate. La `activate` rămân `jurnal-v<versiune>`,
  `jurnal-foto-retete` și `jurnal-ilustratii`. SW-ul nou **așteaptă**: pagina îl activează la pornire (primele 8 s, fără
  antrenament în curs) și reîncarcă; altfel apare „Versiune nouă” cu „Reîncarcă” (niciodată forțat).
- **Ilustrațiile** au versiune proprie (`VERSIUNE_ILUSTRATII` în figuri.js = `versiune` din `ilustratii/lista.json`,
  calculată din conținut) și cache propriu; o actualizare de cod nu le mai descarcă. `tools/ilustratii/optimizeaza.mjs`
  (svgo, instalat separat în `tools/ilustratii/node_modules`, ignorat de git) rulează generatorul, optimizează (trasee cu
  1 zecimală la desenele mari, rotunjite la miniaturi, trasee identice refolosite, capetele gradienților rotunjite) și scrie
  `ilustratii/amprente.json` (amprenta desenului brut și a celui optimizat; testul verifică generatorul fără svgo).
  Dosarul: 10,3 MB → 6,2 MB (−40%). Verificat: diferență de pixeli ≤ 0,5% la 1300 px pe toate desenele mari.
  `removeOffCanvasPaths` nu se folosește (ștergea trunchiul din desenele culcate).
- **Nutriția la cerere** (`incarcare.js`, `SCRIPTURI_NUTRITIE`): rețetele, alimentele, ecranele de nutriție și scanarea
  (~450 KB) se încarcă la prima intrare într-un ecran de nutriție (sau la pornire dacă modul salvat e Nutriție), cu
  promisiune unică și reîncercare. Nucleul păstrează stratul de date (nutritie-calcul, nutritie-zi, cafea,
  nutritie-cumparaturi, nutritie-generator, scanare-istoric), folosit de backup, sincronizare și setări. Acțiunile cerute
  înainte de încărcare (fila aleasă) așteaptă în `dupaIncarcareNutritie`. Scripturile din nucleu au `defer`.
- **Liste lungi** (`deseneazaPeBucati` în ui.js): rețetele și exercițiile se creează câte 30, restul cu IntersectionObserver
  pe o santinelă; căutarea și filtrele lucrează pe toată lista.
- Lighthouse (mobil, cu gzip ca pe GitHub Pages): 86 → 96; FCP 2,4 s → 1,0 s. Cu „Slow 3G”, a doua deschidere afișează
  Acasă în ~0,2 s.

## Îmbunătățiri — Etapa 4: nutriție și navigare (v57)

- **„+ Adaugă” rapid**: butonul plutitor `#btn-adauga-rapid` (Acasă din Nutriție și Ziua mea; `actualizeazaButonAdaugare`
  în main.js) deschide foaia `deschideAdaugareRapida`: masa preselectată după oră (`masaDupaOra`: < 10:30 mic dejun,
  < 12:00 gustarea 1, < 15:30 prânz, < 18:30 gustarea 2, apoi cină), Din poză / Rețetă / Aliment și „Recente”
  (`recenteNutritie`: ultimele 5 lucruri diferite din 14 zile; `copieIntrareRecenta`: id nou, rețetele neîncepute,
  alimentele și mesele din poză mâncate; cu „Anulează”). Rețeta din foaie se adaugă direct (o porție): 3 atingeri.
- **Ziua mea**: mesele goale sunt câte un rând („Gustarea 2 · Adaugă”) care deschide foaia pe masa respectivă;
  cafeaua și generatorul sunt sub mese; analiza e un link text („Vezi analiza nutriției”).
- **Acasă (Nutriție)**: primul card e „Azi” (`cardAziMasa`: kcal rămase / mâncate, proteinele, macro, următoarea masă
  cu „Am mâncat-o”, „+ Adaugă”). Au plecat „Fotografiază masa” (e în foaie) și plăcile Rețete/Cumpărături/Planificator/
  Analiză (sunt în bara de jos). Fără ținte și fără plan: un singur card, cu ghidul țintelor și „Generează planul zilei”.
- **Acasă (Sală)**: „Următorul antrenament” e în cardul „Ultimul antrenament” (rutina făcută cel mai demult apare prima,
  „Sugerată”; fără rutine: grupele lucrate cel mai demult). „Notează-ți greutatea” nu mai e în „Primii pași” (cardul
  Greutate corporală e singurul loc).
- **Ghidul țintelor** (`deschideGhidTinte`, o singură foaie, 3 ecrane): greutatea de azi (se salvează în Corp ca
  cântărire, doar dacă e nouă sau diferită), profilul, obiectivul cu țintele calculate de `estimeazaTinte` (aceeași
  formulă), editabile; avertismentul medical rămâne. „Le știu deja” / țintele existente: `deschideTinteManual`.
- **Profilul unic**: `setari.profil { inaltimeCm, anNastere, sex, activitate }` (corp-calcul.js: `curataProfil`,
  `profilDinSetari`, `setariCuProfil`). Câmpurile vechi rămân ca oglindă pentru versiunile vechi; o oglindă care diferă
  de profil a fost schimbată de o versiune veche (cea nouă le scrie pe amândouă), deci e mai recentă și se preia.
  Migrarea se face la fiecare citire a setărilor (idempotentă), profilul se sincronizează și intră în backup ca restul
  setărilor. Greutatea țintă rămâne în `setari.obiectiv` (are punctul de plecare și data), editată în același card din Corp.
- **Filtre la fel** în Exerciții și Rețete: căutarea, un rând scurt (grupa / masa, defilare orizontală) și „Filtre (n)”
  care deschide `deschideFoaieFiltre` cu toate filtrele (+ sortarea la rețete) și „Resetează”; filtrele active apar ca
  chip-uri cu ✕ sub căutare (`deseneazaFiltreActive`).

## Îmbunătățiri — Etapa 5: setări, Corp, texte, moduri, catalog (v58)

- **Setări pe categorii.** Ecranul Setări arată o listă (`#setari-lista`): Cont și sincronizare, Antrenament, Progresie, Scanarea meselor, Aspect, Date și backup, Despre. Fiecare rând are o stare scurtă (`stariSetari()` din main.js: „Odihnă 1:30”, „Ultimul backup: …”, „Versiunea 58”). O categorie se deschide ca ecran separat (`deschideCategorieSetari`), cu titlul ei și „Înapoi”; în istoric, categoria e `fila` pentru `ecran-setari` (navigare.js). „Șterge toate datele” e ultimul card din Date și backup, după `.separator-pericol`.
- **Ecranul Corp.** Sus: greutatea (media pe 7 zile, tendința, graficul) cu un „+” (`deschideCantarire()`, foaie cu focus în câmp). Dedesubt, file: Măsurători / Poze / Profil (`arataFilaCorp`). Formularul „O valoare” stă ascuns în `#loc-formular-valoare` și se mută într-o foaie când e deschis (se întoarce la închidere). Rezumatul gol folosește `.grila-plin` (ocupă tot rândul grilei).
- **Texte adevărate despre date.** `textConfidentialitate(context)` din ui.js ('general', 'stergere', 'poze', 'backup', 'scanare') depinde de `sinc.utilizator`. Elementele cu `data-confidentialitate` se actualizează prin `actualizeazaTexteConfidentialitate()` la pornire, la conectare și la deconectare (cloud.js).
- **Modurile Sală și Nutriție.** Id-urile interne rămân `gym` / `mealprep`. Ambele moduri au aceeași bază (întunecată implicit); `data-mod` schimbă doar accentul (verde / portocaliu). Tema e setarea `setari.tema` ('intunecata' | 'deschisa' | 'sistem'), în Setări → Aspect; tema.js pune `data-tema="deschisa"` pe `<html>` și culoarea barei browserului. „Ca sistemul” ascultă `prefers-color-scheme`. Tema ține de telefon: e în `SETARI_LOCALE` (nu se sincronizează). Filele din bara de jos: „Antrenament” (Sală) și „Ziua mea” (Nutriție).
- **Catalog.** „Aparat pentru adductori” trece de la Cvadricepși la Fese; „Îndreptări românești” de la Fese la Femurali. Exercițiile proprii nu se schimbă.
- `formatNumar` afișează cu virgulă zecimală (79,4 kg).
- Teste: tests/etapa5.test.js; în browser qa43.py.

## Îmbunătățiri — Etapa 6: ștergerea contului, teste pe GitHub, CSP, sincronizare cu marjă (v59)

- **Ștergerea contului.** Setări → Cont → „Șterge contul”: dialog periculos, confirmare prin adresa contului. `contStergere()` (cloud.js)
  așteaptă să se termine o sincronizare în curs, cheamă funcția `sterge-cont`, apoi golește harta de sincronizare și meta (legătura
  cu contul) și deconectează. Datele de pe telefon rămân. Funcția: `supabase/functions/sterge-cont` (logica testabilă în `logica.js`:
  confirmare, toate fișierele din `<id>/…` pe toate nivelurile, ștergere în loturi de 100, apoi contul; un pas eșuat oprește tot).
- **Sincronizare cu marjă.** `MARJA_REV = 1000`: la fiecare tragere se citesc ușor (colectie, cheie, versiune, rev) rândurile cu rev
  în (cursor − 1000, cursor]; `randuriDeAdus()` (sincron.js) alege doar ce harta nu știe în versiunea aceea, iar acelea se aduc întregi
  (`randuriDupaRev`). Motiv: rev-ul se ia la începutul salvării, dar rândul devine vizibil la sfârșit, deci poate apărea în urma
  cursorului. În același ciclu, o versiune a unui rând se procesează o singură dată (deduplicare).
- **CSP** în `index.html`: `script-src 'self'`, `style-src 'self'`, `connect-src` doar proiectul Supabase; fără stiluri inline:
  `el()` pune `style` prin CSSOM (`e.style.cssText`). Plus `<meta name="description">`.
- **GitHub Actions:** `teste.yml` (testele + versiunea la fel peste tot, Node 22); în `supabase-functii.yml` Supabase CLI e fixat la
  2.122.0 și se publică și `sterge-cont`.
- Teste: tests/sterge-cont.test.js, tests/etapa6.test.js, `randuriDeAdus` în tests/sincron.test.js; în browser qa44.py
  (CSP fără încălcări prin toată aplicația, ștergerea contului cap-coadă, salvare întârziată prinsă de marjă).

## Etapa 7, funcția 1: necesarul caloric adaptiv (v60)

- **Calculul** (`necesar-adaptiv.js`, logică pură, nucleu): fereastra de 28 de zile până ieri. Zile valide = ceva bifat ca mâncat,
  nemarcate „nu e notată complet” (`zi.incompleta`), cu cel puțin 50% din țintă (fără țintă: din mediana zilelor notate).
  Greutatea: o valoare pe zi, cântăririle aberante (vârf izolat de peste 3% față de ambele vecine) scoase, zilele lipsă
  interpolate, tendința = medie exponențială α = 0,1 (pentru grafic). Ritmul = panta dreptei prin valorile zilnice dintre prima
  și ultima cântărire din fereastră (media exponențială întârzie ~9 zile și l-ar subestima).
  `necesar = media kcal − ritm (kg/zi) × 7.700` (aproximare), plafonat (ritm ≤ 1,5 kg/săpt., necesar 1.000–6.000) cu semnalare,
  combinat cu formula (Mifflin-St Jeor × activitate) cu ponderea datelor = zile valide / 28 (max. 95%).
  Minim 10 zile valide, 6 cântăriri, interval ≥ 7 zile; altfel „insuficient” cu ce lipsește.
- **Stabilitate**: `istoricNecesar()` recalculează la fiecare verificare săptămânală din ultimele 26 de săptămâni; valoarea afișată
  se mișcă cu cel mult 150 kcal față de săptămâna dinainte. Nu se salvează nimic calculat.
- **Ținta**: necesar + ritmul obiectivului (masă +0,25%/săpt., 0,1–0,5; slăbire −0,5%, 0,25–1; menținere 0) × greutate × 7.700 / 7,
  nu sub `KCAL_MINIM`; macronutrienții cu `impartireMacronutrienti()`.
- **Date noi**: `zileNutritie[].incompleta` (opțional, fără migrare); setări `necesarAdaptiv { pornit, ziVerificare, ritmMasa?, ritmSlabire?,
  proteinePeKg?, raspunsLa? }` și `istoricTinte [{ data, vechi, noi, necesar }]` (max. 52). Intră în backup și în sincronizare
  (setările se sincronizează ca un singur rând; obiectele se înlocuiesc întregi, nu se modifică pe loc: SETARI_IMPLICITE e partajat).
- **Interfață** (`necesar-adaptiv-ui.js`, încărcat cu nutriția): cardul „Verificarea săptămânii” pe Acasă (Nutriție) când
  `verificareDeAratat()`; „Aplică” (cu „Anulează” în notificare) / „Păstrez țintele actuale” / „Cum s-a calculat?” (`pasiCalcul()`).
  Analiză: cardul „Necesarul adaptiv” cu două grafice (necesar pe săptămâni peste kcal zilnice; tendința peste cântăriri).
  Ziua mea: g/kg lângă grame, bifa „Ziua nu e notată complet” (doar dacă funcția e pornită și ziua nu e în viitor).
  Setări → Nutriție: pornit/oprit, ziua verificării, ritmurile, proteinele pe kg, istoricul țintelor.
- Teste: tests/necesar-adaptiv.test.js; în browser qa45.py.

## Protecția meselor mâncate și recuperarea (v61–v63)

- **Incidentul din 28.11.2026**: în Planificator, „−” roșu de lângă caloriile zilei (adăugat în v48) golea ziua dintr-o atingere +
  confirmare, inclusiv mesele mâncate (cafelele rămâneau). Mesele scanate au fost refăcute din istoricul scanărilor.
- **Recuperare** (v61): `planRecuperareScanari()` (scanare-istoric.js) — istoricul scanărilor stă separat de zile și se scrie doar la
  adăugarea în zi (inclusiv „din alimente”), cu data, masa, ora, alimentele și id-ul intrării. „Pune înapoi” (în Istoricul scanărilor
  și în Setări → Scanarea meselor) refăce intrările care lipsesc, bifate ca mâncate, fără să atingă ce e în zi; întâi o copie automată.
- **Protecție** (v63): în Planificator nu mai există golire dintr-o atingere; meniul „…” al zilei are „Copiază în altă zi”,
  „Scoate mesele neîncepute” (mesele mâncate rămân) și, separat, „Șterge toate mesele, inclusiv cele mâncate…” cu confirmare.
  În Ziua mea, „−” pe o masă mâncată cere confirmare. Mesele mâncate șterse stau 30 de zile în „Șterse recent”
  (`{ tip: 'meseZi', inregistrare: { data, mese } }`, `puneMeseInCos`); restaurarea le adaugă înapoi în zi doar pe cele care lipsesc
  (`meseDeRestauratInZi`), fără să suprascrie ce s-a adăugat între timp.
- Necesarul adaptiv (v62): starea de acum folosește zilele până ieri; „Ziua nu e notată complet” e comutator.

## Etapa 7, funcția 2: copierea zilei și a meselor (v64)

- **Logica** (nutritie-zi.js): `copieIntrariCa` (prin `copiazaIntrarea`: id nou, fără stare/blocare/porții mâncate; planificate fără oră),
  `copieZi({ mod: 'adauga' | 'inlocuieste', stare, stergeMancate })` — la înlocuire rămân mesele mâncate/începute, afară de
  `stergeMancate` (cerut separat); cafeaua nu se copiază; ziua sursă nu se schimbă. `copieMasa` (altă zi și/sau altă masă),
  `rezumatMeseZi`, `sugestieCaIeri`, `recentePeMasa`, `frecventePeMasa` (≥ 2 zile în ultimele 30, cu ultima folosire).
- **Interfața** (`nutritie-copiere-ui.js`, încărcat cu nutriția): în Ziua mea, ziua goală are cardul „Copiază ziua de ieri”
  (cu rezumat) / „Copiază din altă zi…” (calendar cu zilele cu mese marcate); meniul „…” de lângă „Ținte” are aceleași opțiuni.
  Dialogul: „Adaug peste” / „Înlocuiesc ziua” (doar dacă ziua are mese) și „Ca planificate” / „Direct ca mâncate”; mesele mâncate
  șterse la înlocuire (după confirmarea separată) intră în „Șterse recent”. „Anulează” rescrie ziua exact cum era (sau o șterge,
  dacă nu exista). Fiecare masă cu conținut are „…” → „Copiază masa în…” (azi / mâine / dată, masa țintă). Mesele goale au
  „Ca ieri: … · N kcal” (ziua dinaintea celei afișate), adăugate ca la „Recente”. Foaia „+ Adaugă”: „Recente la <masă>” și
  „Frecvente (30 de zile)”, care urmează masa aleasă.
- Acasă (Sală): rutinele sunt una pe rând, cu numele întreg.
- Teste: tests/copiere-zi.test.js; în browser qa47.py.

## Etapa 7, funcția 3: înlocuirea exercițiului (v65)

- **Logica** (`inlocuire.js`, nucleu, după catalog.js): `alternativeExplicate(tinta, toate, { echipamentSala })` — scor: aceeași mișcare
  (aceeași ilustrație `poza`) +5, mușchi secundari comuni +2, aceeași categorie +3, același tip +1, alt echipament +1, nivel −1/treaptă;
  cele care cer echipament lipsă (`setari.echipamentSala`, gol = tot) coboară la final cu `lipsa`. `motivAlternativa`: „aceeași mișcare /
  aceiași mușchi / tot picioare (grupa)” + „gantere în loc de bară” sau „tot cu bara”. Grupa veche „Picioare” (exerciții proprii, rămâne
  neschimbată) caută în Cvadricepși, Femurali, Fese, Gambe. `imparteLaInlocuire(ex, nou, serieGoala)`: fără serii bifate → pe loc
  (superset și notă păstrate); cu serii bifate → bifatele rămân la ex, nebifatele (aceleași tipuri, goale) trec la nou, imediat dedesubt
  (supersetul continuă, nota rămâne la ex). `inlocuiesteInRutina` (o singură dată, fără dubluri). `FILTRE_ECHIPAMENT`.
- **Interfața**: „⇄ Schimbă” pe cardul exercițiului (și „Înlocuiește cu o alternativă” în „…”, acum și cu serii bifate); selectorul
  primește `motive`, `lipsa`, `filtruEchipament`, `text`; confirmare cu `textImpartire` înainte de împărțire. Antrenamentul reține
  `stare.rutina { id, nume }` (în ciornă) când pornește dintr-o rutină proprie; după înlocuire: „Folosești … și data viitoare?”
  (Da → `actualizeazaRutina`, put; Doar azi → nimic). Setări → Antrenament: „Echipamentul din sala mea”.
- Istoricul rămâne separat pe exercițiu (seriile se salvează sub numele exercițiului din antrenament).
- Teste: tests/inlocuire.test.js; în browser qa48.py. qa7, qa16, qa34 adaptate (înlocuire permisă cu serii bifate; confirmarea v63).

## Etapa 7, funcția 4: codul de bare (v66)

- **Logica** (`cod-bare.js`, încărcat cu nutriția, fără DOM): `valideazaCod` (EAN-13, EAN-8, UPC-A, UPC-E cu cifra de control;
  UPC-E se extinde în UPC-A; `variante` = formele sub care poate fi salvat codul), `gasesteAlimentDupaCod` (compară fără
  zerourile din față: UPC-A salvat se găsește și ca EAN-13), `produsDinOFF` (nume `product_name_ro` întâi, kcal din kJ ÷ 4,184
  când lipsesc, avertizări pentru valori lipsă sau care nu se potrivesc — `plauzibilScanare`), `alimentDinProdus` (aliment
  propriu `u-…` cu `cod`, `marca`, `ambalajGrame`, porția ca `buc`, `provenienta`), `produsDinAliment`, `cantitatiRapide`
  (porție, tot ambalajul, 100 g, ultima cantitate), `articolDinProdus`, `valideazaValoriManuale`. Teste: `tests/cod-bare.test.js`.
- **Alimente** (`validare.js` → `curataAliment`): câmpuri opționale noi `cod` (8–14 cifre), `marca`, `ambalajGrame`,
  `ultimaCantitate`; se păstrează în backup și în sincronizare ca restul alimentului (fără schimbare de schemă IndexedDB).
- **Serverul** (`supabase/functions/scanare`): acțiunea `cod` — `valideazaCodBare` (cod invalid → 400 `cod_invalid`), aceeași
  limită orară ca la căutări (`verificaRitmCautari`), Open Food Facts `/api/v2/product/{cod}.json` doar cu câmpurile necesare
  (`produsOFFCurat`), încearcă și forma cu 0 în față. Acțiunea `eticheta` — poza tabelului nutrițional către Gemini, cu
  instrucțiune și schemă separate (valori la 100 g, `curataRaspunsEticheta` cu intervale); se numără ca o scanare.
- **Interfața** (`cod-bare-ui.js`): intrări din „+” (Ziua mea) și din foaia „Adaugă alimente”. Scanner: camera din spate
  (`getUserMedia`), cadru, lanternă dacă pista o suportă, „Introdu codul manual”, „Închide”; camera se oprește la citire,
  la închidere și când aplicația trece în fundal. Cititor: `BarcodeDetector` dacă există, altfel zxing-wasm. Căutare: întâi
  alimentele tale (pe loc, fără internet), apoi serverul (cont + internet; altfel mesaj clar). Confirmare: nume, marcă, cod
  (editabile), valori la 100 g (corectabile), sursa cu link, grame cu butoane rapide, masa (preselectată după oră sau din
  „+”) → alimentul se salvează/actualizează cu codul și `ultimaCantitate`, apoi masa în zi (`intrareDinScanare`, sursa
  `alimente`). Negăsit: poză cu eticheta / valori de mână / căutare după nume — toate salvează codul.
- **zxing-wasm 3.1.8** (MIT; motorul zxing-cpp Apache-2.0) în `vendor/zxing/` (vezi `CITESTE.md`): încărcat doar la prima
  deschidere a scannerului, `.wasm` de pe același site (`locateFile`), adrese `?zx=3.1.8`; `sw.js` le ține în cache-ul
  separat `jurnal-zxing`, păstrat la actualizări. CSP: `script-src 'self' 'wasm-unsafe-eval'` (doar compilarea WebAssembly;
  `tests/etapa6.test.js` verifică să nu apară altceva „unsafe”).
- Teste în browser: `qa49.py` (cameră falsă cu un EAN-13 real, CSP păstrat), `qa49b.py` (cache-ul zxing, fără internet).

## Editorul comun de masă (v69, Partea 1)

- `editor-masa.js` (încărcat cu nutriția, după `scanare.js` și `scanare-baze.js`, înainte de `scanare-ui.js`):
  `creeazaEditorMasa(optiuni)` → `{ element, articole, deseneaza(), redeseneaza(), cautaExtern(iduri, text), adaugaArticol(nume),
  potrivesteLocal(a), verifica(), deschide(id) }`. Lista de alimente cu toate uneltele de la scanare (cantitate și unitate,
  încredere, preparare, „Poate fi:”, „Împarte”, scoatere, sursa valorilor cu variante din aplicație / USDA / Open Food Facts,
  căutare, „Scriu eu valorile”, „Salvează în alimentele mele”), adăugarea de alimente, totalul și „Înainte de salvare”.
- **Nu salvează nimic**: primește articolele în forma de lucru (cu `potrivire`) și le dă înapoi în `editor.articole`; cine îl
  folosește le transformă la salvare (`instantaneuArticolScanare`). Fiecare editor își ține starea (rânduri deschise,
  căutări, probleme), deci pot exista mai multe deodată. Rezultatele unei căutări care sosesc după ce editorul a ieșit din
  pagină se păstrează în listă, fără redesenare.
- Opțiuni: `cuPreparare`, `etichetaTotal`, `cautareSus` + `indemnGol` + `laCodBare` (adăugarea fără poză), `ascunse`,
  `butonAdauga`, `dupaTotal()` (elemente între total și listă), `laDesenare()` (după fiecare desenare: ex. butoanele
  dialogului), `derulare()` (poziția derulării păstrată la redesenare). Învelișul `.editor-masa` are `display: contents`.
- `scanare-ui.js`: `creeazaEditorScanare()` (scanarea cu poză și „Adaugă alimente” fără poză), `laDesenareScanare()`
  (numărul de alimente din antet și butoanele), `scanare.articole` citește lista din editor.
- Logică nouă în `scanare-baze.js` (cu teste): `articolGolScanare`, `numeDinCautareScanare`, `articolDinCautareScanare`.
- Test în browser: `qa50.py` compară HTML-ul ecranului de verificare (25 de pași, plus masa salvată) cu versiunea dinainte.

## Poza și editarea completă în „Ziua mea” (v70, Partea 2)

- **Miniatura**: `imagineIntrare` pune pe imaginea mesei din poză `data-poza-intrare`; `incarcaPozeZi()` (după fiecare
  `deseneazaMeseZi`) caută poza în istoricul scanărilor (`pozaPentruIntrare(scanari, idIntrare)` din scanare-istoric.js: cea
  mai nouă scanare cu poză păstrată) doar pentru ziua afișată și eliberează adresele `blob:` vechi la fiecare desenare.
- **Detaliul** (`deschideIntrareScanata(i, stare)` din scanare-ui.js): poza sus (atingere → `arataPozaPeEcran`), sau nota
  „Poza nu mai e păstrată; valorile au rămas.” (doar la mesele din poză); numele, masa, ora și editorul comun cu blocul
  „Adaugă un aliment uitat” (opțiunea `adaugare` din editor-masa.js: căutare, „Cod de bare”, „Adaugă de mână”). Nimic nu
  merge la AI. Starea (Mâncată / Parțial) rămâne; `modificaIntrareScanata(i, { nume, masa, ora, articole })`.
- **Forma de lucru ↔ forma salvată** (scanare-baze.js): `articolLucruDinSalvat(s, id)` păstrează valorile salvate (la 100 g,
  pe porție sau, fără grame, masa ca o porție), unitatea (porția din sursă / ml / porții) și sursa; `articoleSalvateDinLucru`
  întoarce alimentele neatinse **identice** (`_original` + `_amprenta`). Eticheta de încredere: „Salvat”.
- **Salvarea**: `scrieIntrareInZi(data, intrare)` citește ziua din nou și înlocuiește masa (`inlocuiesteIntrareInZi` din
  nutritie-zi.js); notificarea are „Anulează”, care scrie înapoi masa de dinainte.
- **Codul de bare din editare**: `deschideCodBare({ laProdus(aliment, grame), laRenuntare() })` — fără alegerea mesei,
  „Adaugă în listă”; alimentul se salvează în Alimente cu codul; `articolLucruDinAliment` îl pune în editor, iar dialogul
  mesei se redeschide cu aceeași stare (`stare.editor`, nume, masă, oră).
- Teste: `tests/editare-masa-zi.test.js`; în browser `qa51.py` (flux complet) și `qa50.py` (scanarea rămâne identică).

## Mesele din poze salvate la Rețete (v71, Partea 3)

- **Unde stau**: store nou `meseDinPoze` (IndexedDB v13), separat de istoricul scanărilor (`scanari`): istoricul rămâne o
  înregistrare a scanării (miniatură 480 px, regula lui de 30/90 zile, doar pe telefon); masa din poză e „rețeta” ta, refăcută
  și editată, cu poza mare și termen propriu. Forma: `{ id: 'mp-…', nume, masa, articole (forma din zi), total,
  portieIndividuala, poza (Blob ≤ 1024 px, JPEG 0,75 | null), latime, inaltime, creat, folosit, nrFolosiri, permanent,
  modificat, idScanare?, importat? }`. În zi, masa are `idMasaPoza` (validată în `curataIntrareMasa`).
- **Logica** (`mese-din-poze.js`, nucleu, după nutritie-zi.js): `stareMasaPoza` (6 luni de la `folosit`, avertizare la 7 zile,
  „permanent”), `meseDeExpirat`, `meseCareExpiraCurand`, `gasesteDuplicatMasaPoza` (același nume + aceleași alimente),
  `masaPozaDinIntrare`, `actualizeazaMasaPoza`, `folositaMasaPoza`, `intrareDinMasaPoza`, `potrivesteMasaPoza`,
  `retetaDinMasaPoza` („Transformă în rețetă”), `planImportMeseDinPoze` (importul unic), `curataMasaDinPoza` (validare).
  Teste: `tests/mese-din-poze.test.js`.
- **Migrare v12 → v13**: `onupgradeneeded` creează store-ul; `importaMeseDinPozeV13` (la prima încărcare a nutriției,
  marcat în `meta.importMeseDinPoze`) transformă mesele scanate care mai au poza în istoric (o masă per mâncare).
- **Expirarea**: la încărcarea nutriției (`reincarcaMeseDinPoze({ pornire: true })`), mesele expirate trec în „Șterse
  recent” (`STORES_CU_COS`); zilele nu se ating (masa din zi are copia ei).
- **Interfața** (`mese-din-poze-ui.js`): salvarea automată după scanare (`salveazaMasaDinPozaDupaScanare`, cu „Ai deja masa
  asta”), cardurile (Rețete → chip „Din poze”; căutarea din Rețete și din „Adaugă la masă”), refacerea și gestionarea
  (`deschideMasaDinPoza`: editorul comun, „Adaugă în zi” + „Da, așa o fac de acum / Doar azi”, „Salvează doar masa”,
  permanent, altă poză, „Transformă în rețetă”, ștergere), „Recente” cu poza (refacerea repornește termenul), nota de pe
  Acasă, „Actualizezi și masa salvată?” la editarea din „Ziua mea”.
- **Setări**: `setari.meseDinPoze` = `cuPoza` | `faraPoza` | `nu` (separat de `pozeScanare`, care rămâne pentru istoric);
  Setări → Date: spațiul ocupat și „Șterge mesele din poze nefolosite de peste N luni” (cele permanente rămân).
- **Backup**: `meseDinPoze` (poza ca data-URL) în backupul cu poze; validare în `valideazaBackup`.
- **Cont**: colecția `meseDinPoze` cu `fisier: 'poza', fisierOptional: true` (se sincronizează și fără poză); pozele în
  spațiul privat de fișiere (`<cont>/meseDinPoze/<id>`), aceleași reguli ca pozele rețetelor.
- Teste în browser: `qa52.py` (acceptanța din prompt, dubluri, expirare, setări, backup, cont, migrarea reală v12 → v13).
