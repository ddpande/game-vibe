# Ngebut di Atap

**Makin kencang larimu, makin keras tabrakanmu.**

Game 3D di browser tentang seekor kucing yang harus bertahan semalam di atap kota, dikepung merpati dan rakun yang sedang marah. Larimu adalah senjatamu: tabrak musuh saat ngebut, dan jangan pernah berhenti.

![Layar judul: kucing hitam putih gembul di atap kota pada malam hari](docs/images/judul.jpg)

## Cara bermain

Bertahanlah lima menit, kalahkan Raja Rakun, dan lihat fajar.

1. **Bangun kecepatan.** Lari lurus menambah laju; menabrak tembok dan berbelok tajam menguranginya.
2. **Tabrak musuh.** Makin kencang larimu, makin besar damage-nya. Saat pelan, giliran kamu yang diserang.
3. **Kumpulkan camilan.** Naik level, lalu pilih satu dari tiga peningkatan.
4. **Bawa pulang ikan.** Belanjakan di Toko Ikan untuk peningkatan yang tetap ada di malam berikutnya.

| Tombol | Fungsi |
|---|---|
| WASD atau panah | Lari |
| Mouse, atau Q dan E | Putar kamera |
| Spasi | Lompat |
| Shift | Meluncur |
| 1, 2, 3 | Pilih peningkatan |
| B | Buka Toko Ikan, dari layar judul atau layar akhir |
| Esc atau P | Jeda |
| M | Bisukan suara |
| F | Efek visual: penuh, ringan, atau mati |

| Ngebut di antara atap | Dikepung kucing garong | Toko Ikan |
|---|---|---|
| ![Kucing berlari 79 km/jam dengan jejak merah muda](docs/images/ngebut.jpg) | ![Kucing dikepung kucing garong dan merpati](docs/images/dikepung.jpg) | ![Enam peningkatan permanen di Toko Ikan](docs/images/toko-ikan.jpg) |

## Isi game

- **Empat jenis musuh:** merpati yang menukik, rakun yang mengadang, rakun tong yang melempar sampah, dan kucing garong yang menyeruduk.
- **Raja Rakun**, bos yang datang menjelang fajar. Ia baru benar-benar kesakitan kalau kamu menabraknya pada 50 km/jam atau lebih.
- **Sembilan peningkatan** dalam satu malam, termasuk tiga senjata otomatis, ditambah satu senjata gabungan: Benang Penghancur.
- **Enam peningkatan permanen** di Toko Ikan. Simpanannya ada di browser yang kamu pakai.
- **Langit yang berubah** perlahan dari tengah malam sampai fajar.

## Menjalankan di komputer

Butuh [Node.js](https://nodejs.org) versi 22.12 ke atas (22.x), 24, atau 26 ke atas.

```sh
git clone https://github.com/ddpande/game-vibe.git
cd game-vibe
npm install
npm run dev
```

Buka alamat yang muncul di terminal. Kalau game terasa berat, tekan **F** untuk mengurangi efek visual.

| Perintah | Hasil |
|---|---|
| `npm run build` | Versi siap unggah di `dist/` |
| `npm run build:single` | Satu file HTML yang mudah dibagikan, di `dist-single/index.html` |
| `npm run test:unit` | Tes aturan permainan |
| `npm test` | Semua tes, termasuk tes di browser lewat Playwright |

## Mengutak-atik

- [`data/config.json`](data/config.json): kecepatan, jumlah musuh, damage, dan hadiah ikan.
- [`data/upgrades.json`](data/upgrades.json): peningkatan dalam satu malam.
- [`data/shop.json`](data/shop.json): isi dan harga Toko Ikan.
- Saat memakai `npm run dev`, tambahkan `?tune` di akhir alamat untuk mengubah angka lewat slider sambil bermain.

Aturan permainan ada di [`src/game/`](src/game), terpisah dari gambar dan suara. Rancangan game ada di [`design/game-brief.md`](design/game-brief.md).

## Dibuat dengan

TypeScript, [three.js](https://threejs.org), dan [Vite](https://vite.dev). Semua model, tekstur, dan suara dibuat dengan kode, tanpa file aset dari luar.

Game ini dikembangkan bersama Claude Code memakai template [Claude Code Game Studios](https://github.com/donchitos/claude-code-game-studios) karya Donchitos. File template itu masih ada di repo ini, terutama di `.claude/` dan `docs/`. Folder `prototypes/` berisi versi awal game ini dan percobaan lain.

## Lisensi

[MIT](LICENSE). Hak cipta template milik Donchitos.
