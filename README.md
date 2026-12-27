# Chitra Nama — Progressive Step-by-Step Drawing Player (v3)

## Features
- Upload or capture any photo (**Portrait**, **Car**, **Animal**, or **Any Object**).
- **Auto step count** (estimates **5, 6, or 9 steps** from image edge density), or choose manually.
- Generates **real pencil sketch step images** on Vercel via `/api/generate-steps.js` using your `GEMINI_API_KEY`.
- Clean **← Back / Next →** viewer, optional **`4×4` Grid + `A/1` labels**, and **Trace Camera** (`Opacity`, `Torch`, `Lock`).

## Deploy to Vercel
1. Upload this folder to a GitHub repository.
2. Import the repository into **Vercel**.
3. Go to **Settings → Environment Variables** and add `GEMINI_API_KEY`.
4. Redeploy and open the `https://...` URL on your phone.
