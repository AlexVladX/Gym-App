# zxing-wasm 3.1.8 (cititorul de coduri de bare)

- `zxing-reader.js` — build-ul IIFE `dist/iife/reader/index.js` din pachetul npm `zxing-wasm@3.1.8` (global `ZXingWASM`).
- `zxing_reader.wasm` — `dist/reader/zxing_reader.wasm` din același pachet (motorul zxing-cpp compilat în WebAssembly).
- Licențe: zxing-wasm — MIT (`LICENSE-zxing-wasm-MIT.txt`); zxing-cpp — Apache License 2.0 (`LICENSE-zxing-cpp-Apache-2.0.txt`).
- Surse: https://github.com/Sec-ant/zxing-wasm și https://github.com/zxing-cpp/zxing-cpp
- Se încarcă doar la prima deschidere a scannerului (cod-bare-ui.js), de pe acest site (nu de pe CDN: `locateFile`),
  și se păstrează în cache-ul separat `jurnal-zxing` din sw.js. Pe Chrome (Android) se folosește `BarcodeDetector`.
- La o actualizare a bibliotecii: înlocuiește ambele fișiere și schimbă `VERSIUNE_ZXING` din cod-bare-ui.js și sw.js.
