# CloudMind AI - Intelligent Cloud Storage Platform

CloudMind AI is an enterprise-grade cloud storage platform inspired by Google Drive, built from scratch with an original design and modern blue accent branding. The platform includes a responsive web application, an Android mobile application built with React Native and Expo, a shared TypeScript contract package, and a secure Firebase backend with Gemini-powered document intelligence.

---

## Architecture Overview

```
cloudmind-ai/
├── apps/
│   ├── web/               # React 19 + Vite + TypeScript + Tailwind CSS Dashboard
│   └── mobile/            # React Native + Expo SDK 58 + Expo Router Android App
├── functions/             # Firebase Cloud Functions (TypeScript + Gemini API)
├── packages/
│   └── shared/            # Shared TypeScript types, interfaces, and utilities
├── firebase/
│   ├── firestore.rules    # Secure Firestore database rules
│   ├── firestore.indexes  # Composite indexes for fast queries
│   └── storage.rules    # Legacy Firebase Storage access rules
├── firebase.json          # Emulator, Hosting, Functions, and Storage configuration
├── DEVELOPMENT_STATUS.md  # Detailed phase tracking and verification report
└── README.md
```

---

## Quick Start: Development Commands

### 1. Web Application

To run the web application in development mode:

```powershell
cd apps/web
npm install
npm run dev
```

To create a production build:

```powershell
npm run build
```

#### Publish and make the website searchable

The Firebase project configured in `.firebaserc` is `cloudai-web`. The professional Hosting URL is:
`https://cloudmind-ai.web.app/`. The legacy `https://cloudai-web.web.app/` URL is also kept in sync.

1. Build and deploy the web app from the repository root:
   ```powershell
   npm.cmd run build:web
   firebase.cmd deploy --only hosting
   ```
2. Open `https://cloudmind-ai.web.app/` and verify it loads. The site includes a title, description, canonical URL, `robots.txt`, and sitemap to help search engines identify it.
3. In [Google Search Console](https://search.google.com/search-console), add `https://cloudmind-ai.web.app/` as a URL-prefix property, complete Google's ownership verification, and submit `https://cloudmind-ai.web.app/sitemap.xml`.
4. Use Search Console's URL Inspection to request indexing of the homepage. Search results are controlled by Google and can take days or weeks to appear; adding metadata cannot guarantee a particular ranking or a search result for the brand name.

Search engines can index the public homepage, but account files and dashboard data remain behind the app's sign-in and Firebase security rules. Search Console verification must be completed by the site owner.

---

### 2. Android Mobile Application

To start the Expo development server:

```powershell
cd apps/mobile
npx expo start
```

Press `a` in the terminal to launch the Android emulator or scan the QR code with the Expo Go app.

To run a direct Android development build:

```powershell
cd apps/mobile
npx expo prebuild
npx expo run:android
```

#### Generating Distributable Android APK or AAB (EAS Build)

1. Install EAS CLI:
   ```powershell
   npm install -g eas-cli
   ```
2. Log in to Expo:
   ```powershell
   eas login
   ```
3. Generate standalone Android APK for testing:
   ```powershell
   eas build -p android --profile preview
   ```
4. Generate production Android App Bundle (AAB) for Google Play Store:
   ```powershell
   eas build -p android --profile production
   ```

---

### 3. Firebase Cloud Functions & Local Emulators

To build the TypeScript Cloud Functions:

```powershell
cd functions
npm install
npm run build
```

To start the Firebase Emulator Suite (Firestore, Storage, Functions, Auth, and Emulator UI):

```powershell
# From project root
firebase emulators:start
```

The Firebase Emulator UI will be available at `http://127.0.0.1:4000`.

---

## Firebase & AI Configuration

### Zero-Friction Demo Mode
Both the web and mobile applications include seamless local demo fallbacks. If no live Firebase project is configured, the platform boots immediately with sample files, storage metrics, and interactive previews for testing.

### Connecting Your Real Firebase Project

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Enable:
   - **Authentication** (Email/Password)
   - **Cloud Firestore**
3. Configure the Firebase web client environment in `apps/web/.env` (copy `apps/web/.env.example` if needed):
   ```ini
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
   ```
4. Create `apps/mobile/.env` (copy `apps/mobile/.env.example`) and configure matching Firebase environment variables:
   ```ini
   EXPO_PUBLIC_FIREBASE_API_KEY=your_api_key
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   EXPO_PUBLIC_FIREBASE_APP_ID=your_mobile_app_id
   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
   ```

### Supabase Storage

1. Create a Supabase account and a project on the **Free** plan.
2. In the Supabase dashboard, open **Storage** and create a private bucket named `user-files`. Do not make it public; set its maximum file size to 100 MB.
3. In **Project Settings → API**, copy the project URL and publishable/anon key into both app environment files above. These client values are not service-role secrets.
4. In Supabase, set the Firebase project ID as an Edge Function secret. From the repository root, install the Supabase CLI if needed, log in, and link the project:
   ```powershell
   npx.cmd supabase login
   npx.cmd supabase link --project-ref your_supabase_project_ref
   npx.cmd supabase secrets set FIREBASE_PROJECT_ID=your_firebase_project_id
   ```
   Get the project ref from the Supabase dashboard URL (`/project/<project-ref>`). The Edge Function verifies Firebase ID tokens itself, so its Supabase JWT verification is disabled in `supabase/config.toml`. Supabase injects the server-only secret API key into the Edge Function; do not copy it into either app `.env` or source code.
5. Deploy the Edge Function:
   ```powershell
   npx.cmd supabase functions deploy storage-operations
   ```
6. Build and deploy the web app:
   ```powershell
   npm.cmd run build:web
   firebase.cmd deploy --only hosting
   ```
   Rebuild/restart the mobile app after adding its environment values.
7. Test a new small upload, preview/download, and permanent delete. New files use Supabase. Existing Firebase Storage files remain supported at their existing URLs; moving those objects requires a separate data migration.

The Supabase Free plan currently includes 1 GB of file storage and may pause projects after inactivity. Check [current limits and pricing](https://supabase.com/pricing).

8. **Optional AI features:** the existing Gemini document assistant still runs on Firebase Cloud Functions, separate from file storage. Deploying or using it may require the Firebase Blaze plan. To enable it, create a key in [Google AI Studio](https://aistudio.google.com/apikey), save it and the Supabase URL/service-role key as Functions secrets, then deploy the Function:
   ```powershell
   firebase.cmd functions:secrets:set GEMINI_API_KEY
   firebase.cmd functions:secrets:set SUPABASE_URL
   firebase.cmd functions:secrets:set SUPABASE_SERVICE_ROLE_KEY
   firebase.cmd deploy --only functions:aiDocumentAssistant
   ```
   These Firebase secrets are only for the optional AI Function; file upload, download, and deletion use Supabase Edge Functions and do not require Firebase Functions secrets.
   Document text sent for analysis is processed by Google; avoid sensitive documents unless you accept Google's applicable data terms.

---

## Key Features

- **Google Drive-Style Workspace**: Clean light/dark dashboard with category filters, breadcrumbs, and drag & drop file uploads.
- **AI Document Assistant**: Summarize PDFs, ask questions with context citations, extract keywords, generate outlines, and compare files.
- **AI Semantic Search**: Natural language search queries that find files based on concepts rather than exact filenames.
- **Private Supabase Storage**: Firebase-authenticated signed uploads/downloads and 100MB per-object upload validation.
- **Android Parity**: Native file picker, camera/media upload, document previews, and system share sheet integration.
