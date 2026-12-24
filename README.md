# Tawuran BTC

Pasar Bitcoin live sebagai tawuran 3D: pasukan BUY lawan SELL di sebuah gang.

![Screenshot](docs/screenshot.png)

- **Garis depan = harga.** Jalanannya adalah sumbu harga; harga naik berarti SELL dipukul mundur.
- **Jumlah pasukan = volume taker** 60 detik terakhir, satu skala untuk dua kubu.
- **Whale** masuk sebagai raksasa.

Simulasinya ditulis di [Blood](https://github.com/anomalyco/blood) (`battle.blood`) dan di-compile ke WebAssembly. Rendering WebGL2, data, dan suara ada di `web/`. Datanya dari market data publik Binance (BTC/USDT spot), tanpa API key dan tanpa backend.

## Build

Butuh `blood`, `clang`, `wasm-ld`, dan `bun`.

```sh
blood test
bun build.js           # hasilnya satu file: dist/index.html
bunx wrangler deploy   # deploy ke Cloudflare Workers
```
