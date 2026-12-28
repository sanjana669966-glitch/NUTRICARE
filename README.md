# NUTRICARE – Web-Based Health and Nutrition Awareness System

**Smart Nutrition and Health Awareness System**  
**Tagline:** *Your Health, Your Nutrition, Your Care.*

NUTRICARE is a complete, responsive, multilingual health and nutrition awareness web application built with React, Tailwind CSS, and Firebase. It helps ordinary users understand common health topics, answer awareness questions, review scanned documents, and receive general food and doctor-consultation guidance in simple language.

> **Important:** NUTRICARE is for health awareness only. It does **not** diagnose diseases, prescribe medicine, or replace professional medical advice.

## Features

- **7-language support:** English, Telugu (తెలుగు), Kannada (ಕನ್ನಡ), Hindi (हिन्दी), Tamil (தமிழ்), Malayalam (മലയാളം), Urdu (اردو) with full UI translation and RTL layout for Urdu.
- **8-stage flow:** Home/Registration → Dashboard → Scanner → Sectors → Sector Info → Assessment → Suggestions → Doctor Guidance → Report/History.
- **6 health sectors:** Nutritional Deficiencies, Dehydration & Hydration, Malnutrition & Healthy Diet, Blood Pressure Awareness, Diabetes Awareness, Low Haemoglobin/Anaemia.
- **Sector-specific content:** Definitions, causes, symptoms, body effects, complications, prevention, helpful foods, and doctor-consultation guidance per sector.
- **7-question awareness questionnaire per sector** with Yes/No/Sometimes answers, additional symptom text, progress indicator, validation, and emergency warning banner. No diagnosis or severity scoring.
- **Personalized food guidance:** Food preference selection and a daily Indian-food timetable (morning/lunch/evening/night). Includes clear notes that whole fruits are not always replaceable by juices and that needs differ.
- **Scanner (5 categories):** Food/grocery labels (brand, ingredients, nutrition with printed basis, additives, allergens, expiry/storage, suitability and alternatives), medicine packs (readable label details, expiry/schedule warnings; no dosage advice), X-rays (type/body-part identification, optional consented vision-AI visual observations separated from suspected and radiologist-report findings, limitations and specialist suggestion), blood/urine/other lab reports (deterministic numeric status with printed report ranges preferred), and other documents. Prescription scanning is not included.
- **Firebase integration:** Auth, Firestore collections, Storage uploads, security rules. **Demo mode** works without Firebase credentials using local browser storage.
- **PDF report:** Downloadable multilingual summary rendered from the report view.
- **Responsive UI:** Mobile, tablet, desktop; accessible contrast; loading/error/empty states; image fallbacks.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite 5 |
| Styling | Tailwind CSS 3 |
| Icons | Lucide React |
| Routing | React Router DOM 6 |
| Auth/DB/Storage | Firebase Auth, Firestore, Storage |
| OCR | Tesseract.js (browser-side) |
| PDF reading | pdfjs-dist |
| PDF export | jsPDF + html2canvas |
| Barcode | Browser `BarcodeDetector` API when available |

## Folder Structure

```text
nutricare/
├── .env.example
├── .gitignore
├── README.md
├── api/
│   ├── assistant.js                 # Secure server-side AI Voice Assistant endpoint
│   └── scan.js                      # Secure server-side scanner AI (vision for X-rays, consent + Firebase auth required)
├── firebase.rules.firestore
├── firebase.rules.storage
├── index.html
├── netlify.toml
├── package.json
├── postcss.config.js
├── public/
│   ├── _redirects
│   ├── icon.svg
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── manifest.webmanifest
│   └── robots.txt
├── tailwind.config.js
├── vercel.json
├── vite.config.js
├── scripts/
│   └── check-translations.mjs
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── index.css
    ├── assets/                    # Local SVG illustrations/fallbacks
    ├── components/
    │   ├── Breadcrumbs.jsx
    │   ├── Footer.jsx
    │   ├── LanguageSelector.jsx
    │   ├── Layout.jsx
    │   ├── Navbar.jsx
    │   ├── ProtectedRoute.jsx
    │   ├── RegistrationForm.jsx
    │   ├── SmartImage.jsx
    │   ├── StepProgress.jsx
    │   └── UI.jsx
    ├── context/
    │   ├── AppProvider.jsx
    │   ├── AssistantProvider.jsx
    │   └── LanguageProvider.jsx
    ├── data/
    │   ├── images.js
    │   ├── languages.js
    │   └── sectors.js
    ├── hooks/
    │   ├── useApp.js
    │   ├── useOnlineStatus.js
    │   └── useTranslation.js
    ├── pages/
    │   ├── AssessmentPage.jsx
    │   ├── DashboardPage.jsx
    │   ├── DoctorPage.jsx
    │   ├── HistoryPage.jsx
    │   ├── HomePage.jsx
    │   ├── LoginPage.jsx
    │   ├── NotFoundPage.jsx
    │   ├── ReportPage.jsx
    │   ├── ScannerPage.jsx
    │   ├── SectorInfoPage.jsx
    │   ├── SectorsPage.jsx
    │   └── SuggestionsPage.jsx
    ├── services/
    │   ├── assistantEngine.js
    │   ├── authService.js
    │   ├── dataService.js
    │   ├── firebase.js
    │   ├── localStore.js
    │   ├── ocrService.js
    │   ├── pdfService.js
    │   ├── scanAiService.js
    │   ├── storageService.js
    │   └── voiceService.js
    ├── translations/
    │   ├── en.json
    │   ├── te.json
    │   ├── kn.json
    │   ├── hi.json
    │   ├── ta.json
    │   ├── ml.json
    │   └── ur.json
    └── utils/
        └── helpers.js
```

## Installation

```bash
# 1. Install dependencies
npm install

# 2. Start development server
npm run dev

# 3. Production build
npm run build

# 4. Preview production build
npm run preview

# 5. Check translation key parity
npm run check:translations
```

The dev server runs on Vite (default `http://localhost:5173`). It is **not** a public deployment URL.

## GitHub Pages Deployment (configured)

Repository: https://github.com/sanjana669966-glitch/NUTRICARE  
Expected public URL: https://sanjana669966-glitch.github.io/NUTRICARE/

`.github/workflows/deploy-pages.yml` installs dependencies, checks translations, builds with `VITE_BASE_PATH=/NUTRICARE/`, and publishes `dist` through the official GitHub Pages action.

1. In the repository, open **Settings → Pages → Build and deployment**.
2. Set **Source** to **GitHub Actions** (required once; the workflow cannot publish until this is selected).
3. Push to `main`. The **Deploy NUTRICARE to GitHub Pages** workflow runs automatically.
4. Open the workflow run in the **Actions** tab. When it succeeds, use the URL above.
5. Add the same Firebase `VITE_*` variables as repository **Secrets and variables → Actions → Variables** if you want live Firebase instead of Demo Mode, then rerun the workflow. Firebase web config values are public client values; never add service-account JSON or private keys.
6. In **Firebase Console → Authentication → Settings → Authorized domains**, add `sanjana669966-glitch.github.io`.

GitHub Pages has no server-side SPA rewrite, so `public/404.html` and the inline restore script in `index.html` keep deep links such as `/NUTRICARE/dashboard` working after refresh. `BrowserRouter` automatically uses the `/NUTRICARE` basename from `VITE_BASE_PATH`. If you later use a custom domain at the root, change the workflow value to `VITE_BASE_PATH: /` and redeploy.

## Public Deployment (Vercel / Netlify alternative)

The frontend is a client-side React + Vite app; Firebase supplies Auth, Firestore and Storage directly from the browser. Optional secure AI features (`/api/assistant.js` and `/api/scan.js`) run server-side, so deploy those API functions with your host (e.g. Vercel Functions) and set the server-only environment variables there. `vercel.json` already contains the SPA rewrite, so refreshing `/dashboard`, `/scanner`, `/report`, etc. serves `index.html` correctly.

### 1. Upload to GitHub

```bash
git init
git add .
git commit -m "NUTRICARE responsive deployment ready"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repository>.git
git push -u origin main
```

Make sure `.env` is **not** committed (it is ignored). Commit `.env.example` instead.

### 2. Connect GitHub to Vercel

1. Sign in at https://vercel.com and choose **Add New… → Project**.
2. Import the GitHub repository above. If the repo is nested, set **Root Directory** to the NUTRICARE folder.
3. Vercel detects Vite. Confirm:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** `npm install`
4. Add the Firebase `VITE_*` variables under **Environment Variables** (same names as `.env.example`). Leave them unset to run in Demo Mode. Never add private service-account JSON or server keys here.
5. Click **Deploy**.
6. Open the verified `https://…vercel.app` URL shown by Vercel. Add a custom domain in **Project Settings → Domains** if desired.

If using Netlify instead, `netlify.toml` and `public/_redirects` already set `npm run build`, publish `dist`, and rewrite all routes to `/index.html`. Add the same `VITE_*` variables in **Site settings → Environment variables**.

### 3. Firebase after deployment

1. In **Firebase Console → Authentication → Settings → Authorized domains**, add the exact Vercel/Netlify domain (and any custom domain). Without this, sign-in fails in production.
2. Publish `firebase.rules.firestore` in Firestore Rules and `firebase.rules.storage` in Storage Rules.
3. Rebuild/redeploy after changing environment variables so the values are baked into the production bundle.
4. If hosting under a sub-path, set `VITE_BASE_PATH=/sub-path/`; otherwise keep `/`.

### 4. Test the public URL

Open the real HTTPS URL (not localhost) and test at 320, 375, 425, 768, 1024 and 1440 px using browser dev tools or real devices:

- Android Chrome, iPhone Safari, tablet, Windows Chrome/Edge/Firefox, macOS Chrome/Safari/Firefox.
- Check registration, all seven languages, Urdu RTL, all six sectors, questionnaire, symptom text, diet preferences, all five scanner types (food, medicine, X-ray, report, other), save/delete history, PDF download, sign-in/logout, and page refresh on deep routes.
- Check DevTools Console for errors and the Network tab for failed image/Firebase requests.

> A public URL only exists after a successful Vercel/Netlify deployment. This README and the local build are deployment preparation, not proof of publication.

## Firebase Setup

NUTRICARE works in **Demo Mode** without Firebase. To enable real Auth/Firestore/Storage:

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/).
2. Add a Web App and copy its config values.
3. Create `.env` from `.env.example` and fill:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
4. Enable **Authentication > Email/Password**.
5. Create **Cloud Firestore** and **Storage**.
6. Apply security rules:
   - Firestore: paste `firebase.rules.firestore`
   - Storage: paste `firebase.rules.storage`
7. Restart `npm run dev`.

### Firestore collections

- `Users` – profile (name, age, gender, weight)
- `HealthAssessments` – saved assessment summary
- `SymptomResponses` – questionnaire answers and additional symptoms
- `DietPreferences` – selected food preferences
- `ScannerUploads` – scan metadata, extracted text, storage path
- `HealthHistory` – lightweight history references

### Security notes

- Passwords are never stored manually; Firebase Auth handles credentials.
- Demo mode stores only a lightweight local identifier; no password is persisted.
- Storage rules restrict reads/writes to the authenticated owner (`users/{uid}/...`).
- Do not make medical uploads public.

## How to Test

1. **Language:** On Home, switch between all seven languages. Confirm nav, form, buttons, errors change. Urdu should render RTL. Reload page – language persists.
2. **Registration:** Submit empty/invalid form to see validation. Register valid details; confirm redirect to Dashboard.
3. **Dashboard:** Verify profile card, History/Scanner cards, Next button to Sectors, recent activity.
4. **Scanner:** Upload image/PDF for each of the five types. Check progress, preview, OCR extraction, demo sample, save, delete. Food shows nutrition basis, additives/allergens and alternatives; medicine shows readable label details, expiry warning and no-dosage disclaimer; X-ray identifies/confirms type and body part, optionally uses consented vision AI for cautious visual observations, and separates suspected findings from radiologist-report findings with limitations and a suggested specialist; reports show deterministic numeric status with printed ranges preferred.
5. **Sectors:** Open each of 6 cards; confirm sector-specific info changes on Sector Info page.
6. **Assessment:** Answer 7 sector-specific questions; try continuing with missing answer to see validation; add additional symptoms; check progress.
7. **Suggestions:** Select food preferences; review daily timetable; confirm whole-fruit/individual-needs/no-supplement notes.
8. **Doctor:** Check specialist/tests/prepare guidance and routine/prompt/emergency distinction. Emergency banner appears for urgent symptoms.
9. **Report/History:** Save assessment, download PDF, view in History, delete record. Confirm empty states.

## External APIs / Credentials

- **Firebase** (optional): Auth, Firestore, Storage – requires `.env` config.
- **Secure AI backend** (optional): `OPENAI_API_KEY`, `OPENAI_MODEL`, optional `OPENAI_VISION_MODEL` (X-ray vision analysis), `FIREBASE_PROJECT_ID` (ID-token verification), and `CORS_ORIGIN` are **server-side only** – never prefix them with `VITE_` or put them in frontend code. Point the frontend at the backend with `VITE_API_BASE_URL` when hosted separately. With consent and a signed-in Firebase account, `/api/scan` sends the image to a vision-capable model for cautious visual observations; X-ray analysis is unavailable otherwise (never OCR-only).
- **Tesseract.js OCR**: runs in browser; language data fetched from CDN by default.
- **pdfjs-dist**: bundled worker for PDF-to-image OCR.
- **Unsplash images**: used as remote visuals with local SVG fallbacks. No API key required.

## Safety & Medical Disclaimer

NUTRICARE provides general health and nutrition awareness only. It does not diagnose conditions, assign medical severity scores, confirm X-ray findings, prescribe medicines/supplements, or replace qualified medical care. X-ray assistance is educational visual observation, not a validated radiology service; only a qualified radiologist can confirm findings. For serious symptoms (chest pain, severe breathing difficulty, fainting, confusion), seek emergency care immediately. In India, emergency ambulance: **108**.
