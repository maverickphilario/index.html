# Catatan BAB — Pelacak Pencernaan

Made by **MavePhil**. All rights reserved.

Aplikasi pelacak kesehatan pencernaan harian dengan skala Bristol 1–7, analisis gaya hidup & hidrasi, grafik statistik, dock **Liquid Glass solid**, Studio/Game **3D (Three.js)**, dan fitur **Tanya Pencernaan** bertenaga AI.

## Penyimpanan Data

- Catatan BAB, riwayat check-in, profil, rekor game 3D, dan pengaturan suara disimpan secara lokal di `localStorage` browser perangkatmu.

## Menjalankan di Lokal

```bash
npm install
cp .env.example .env
# Isi GEMINI_API_KEY di dalam file .env
npm run dev
```

## Deploy ke GitHub & Netlify (Tanya Pencernaan Tetap Aktif)

Proyek ini sudah dilengkapi `netlify.toml` dan serverless function `netlify/functions/ask.ts` yang otomatis menangani endpoint `/api/ask` saat di-deploy ke Netlify.

1. Push repository ini ke **GitHub**.
2. Di **Netlify**, pilih **Add new site → Import an existing project** lalu hubungkan repo GitHub kamu.
3. Netlify akan otomatis membaca pengaturan dari `netlify.toml` (`npm run build`, folder `dist`, dan functions `netlify/functions`).
4. Buka **Site configuration → Environment variables**, lalu tambahkan variabel baru:
   - **Key**: `GEMINI_API_KEY`
   - **Value**: API key milikmu
5. Klik **Trigger deploy / Redeploy site**. Setelah selesai, tombol ikon **`?` (Tanya Pencernaan)** langsung aktif di domain Netlify kamu dengan kunci API tetap aman di sisi server.
