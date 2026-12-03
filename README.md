# BiteDay

A mobile-first calorie and protein PWA built with React, Vite, Firebase Auth, and Firestore.

## Features

- Mifflin–St Jeor maintenance estimate, activity levels, loss/maintenance/gain goals, and editable calorie/protein targets.
- Fast breakfast/lunch/dinner/snack logging from one shared private library.
- Ingredient adjustments, portion multipliers, favorite meals, and custom recipes or name-plus-calorie meals.
- Retained historical meal/target snapshots, editable calendar history, and repeat-meal shortcuts.
- Weekly weigh-ins, in-app reminders, observed weight trends, and separately labeled theoretical forecasts.
- Installable app shell, offline Firestore persistence, pending-write indicators, and synchronization after reconnection.

## Account limitation

This first version uses **automatic anonymous Firebase authentication**, not Google login. Each browser has its own private account. Clearing browser storage or resetting the account loses access; cross-device login/recovery is not implemented. On some platforms, an installed PWA may have a separate storage context from the browser.

Do not use this version as the sole record of important health information. Resetting a device clears local access/cache but does not delete its cloud records.

## Development

Use Node 24 LTS (the Firebase Hosting CLI dependencies currently support Node 20/22/24).

```sh
npm ci
npm run dev
```

Public Firebase web configuration for `trackit-93466` is provided in `src/firebase.js`. Optional overrides are documented in `.env.example`; store local overrides in `.env.local`. Never commit administrator keys, OAuth tokens, or service-account credentials.

Anonymous authentication must be enabled in the Firebase console. Firestore rules restrict every collection to the authenticated owner; there is no public writable database.

## Checks

```sh
npm run lint
npm test
npm run build
```

Firebase emulator tests need Java 21+ on **PATH**, not just `JAVA_HOME`. On macOS:

```sh
export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
export PATH="$JAVA_HOME/bin:$PATH"
npx playwright install chromium webkit
npx firebase emulators:exec --project demo-biteday --only auth,firestore \
  'npm run test:rules && npm run test:e2e'
```

Browser tests build against a **demo emulator project**. Always rebuild with emulators disabled before a real deployment:

```sh
VITE_USE_EMULATORS=false npm run build
firebase deploy --project trackit-93466 --only hosting,firestore
```

The build creates PNG icons and a content-versioned service worker. Only same-origin static assets are cached by the service worker; private data is managed by Firestore's IndexedDB persistence.

## Data model

Private collections live under `users/{uid}`: `settings/profile`, `revisions`, `meals`, `ingredients`, `entries`, `days`, `weights`, and `reminders`. Entries are flat user-owned documents with a date key, which lets the small initial app derive calendar/day totals consistently from a single subscription. This MVP loads the private history; larger datasets would need paginated reads.

Different entries merge across connections; simultaneous edits of one document are last-write-wins. Keep one active tab for reliable single-tab offline persistence. Resetting local storage while another tab is open can fail; close other tabs first.

## Estimate limitations

The calculator follows the [documented Mifflin–St Jeor formula](https://www.calculator.net/calorie-calculator.html), not a fixed example screenshot.

Starter nutrition values, slice weights, whole-fish yields, restaurant servings, and cooking-oil consumption are **generic editable estimates**, not verified restaurant or brand nutrition. Check package labels and real portions. Rice in tava oriz is **cooked**; pasta is **dry**; the lemoni recipe makes **two servings**. Protein may be unknown and is never silently replaced by a complete zero-protein result.

Historical totals describe logged food, not proof of complete intake. The theoretical forecast uses an approximate 7,700 kcal/kg scenario and ignores metabolic adaptation; measured trends also fluctuate. Neither forecast is a promised date or medical advice.

Adult general-use product only. Goal forecasting is limited to the agreed BMI/target guardrails. Warning-free targets are not guaranteed medically safe.
