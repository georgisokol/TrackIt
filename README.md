# BiteDay

A mobile-first calorie and protein PWA built with React, Vite, Firebase Auth, and Firestore.

## Features

- Google login, explicit guest access, and safe guest-to-Google account linking.
- Short Body / Activity / Goal setup, tap-friendly activity choices, and a compact phone dashboard.
- Fixed-scale touch UI: pinch zoom is blocked while normal scrolling remains available.
- Free English dictation / typed meal entry, familiar-recipe matching, and editable ingredient review before logging.
- Individual foods with preparation-specific nutrition, private overrides, and voice aliases.
- Mifflin–St Jeor maintenance estimate, activity levels, loss/maintenance/gain goals, and editable calorie/protein targets.
- Fast breakfast/lunch/dinner/snack logging from one shared private library.
- Ingredient adjustments, portion multipliers, favorite meals, and custom recipes or name-plus-calorie meals.
- Retained historical meal/target snapshots, editable calendar history, and repeat-meal shortcuts.
- Weekly weigh-ins, in-app reminders, observed weight trends, and separately labeled theoretical forecasts.
- Installable app shell, offline Firestore persistence, pending-write indicators, and synchronization after reconnection.

## Accounts

The login screen offers **Continue with Google** and **Continue as guest**. Google accounts sync across devices and local/deployed origins when using the same Firebase project and Google account.

Guests use private anonymous Firebase accounts. The guest choice persists for that browser tab's session; clearing browser storage or resetting an unlinked guest loses access. Connecting a new Google account links the guest in place, retaining its UID, profile, meals, and history.

If Google already belongs to another BiteDay account, no automatic switch or merge occurs. The user can keep the guest or download/acknowledge a guest backup before explicitly switching to the existing Google account. Switching loses browser access to the unlinked guest; its cloud records stay separate. Backups contain private tracking data, not authentication credentials. Import/automatic merging is not implemented.

Sign-out clears private device caches and returns to the login screen. Close other BiteDay tabs if cache clearing fails. On some platforms an installed PWA has separate browser storage; Google login restores the same cloud account.

## Voice and individual foods

Tap the microphone beside **What's on the menu?**, speak in English, then review the detected foods. English quantities and aliases are matched locally: no paid speech/AI API, API key, or new backend service. The browser/platform may process audio through its own service; BiteDay does not retain audio or raw transcripts.

Browser speech recognition may need internet and may be unavailable in an installed iPhone PWA. Permission/service errors are shown explicitly. The same text box accepts typing or the phone keyboard's English dictation. Physical iPhone microphone operation still needs a real-device check.

Review asks about missing quantities, preparation, and whole-fish versus edible weight. Explicit grams override slice counts. Fried meat/fish asks about consumed fat; prepared fries already include an oil estimate. Unmatched foods remain unresolved until matched, removed, or added to the food catalog with nutrition.

Clear named-meal matches open their complete saved recipes directly in editable review; ambiguous names such as “TOTO” require a recipe selection. Nothing is logged until confirmation. “Three eggs omelette” means one omelette with 150 g of eggs (the editable 50 g/large-egg estimate), not three full recipes or an extra omelette ingredient. Spoken quantities replace matching rows, unquantified familiar ingredients retain their saved portions and nutrient snapshots, and explicit omissions such as “without bread” remove those defaults. Extra foods are retained; **Use only spoken foods** discards unspoken recipe defaults. A weight near the whole recipe name requires confirmation rather than an unreliable raw/cooked weight conversion. Calorie-only saved meals can be logged individually; mixed calorie-only meals and other foods must be logged separately.

**Library -> Foods** supports manual portions and private nutrition/alias editing. Built-in foods are available to existing accounts without reseeding their meals. Overrides apply to newly selected foods; saved recipes and historical logs preserve their nutrient snapshots. Some cooked defaults explicitly estimate 20-25% cooking weight loss from raw defaults, excluding added fat; these are estimates, not verified cooked servings.

## Development

Use Node 24 LTS (the Firebase Hosting CLI dependencies currently support Node 20/22/24).

```sh
npm ci
npm run dev
```

Public Firebase web configuration for `trackit-93466` is provided in `src/firebase.js`. Optional overrides are documented in `.env.example`; store local overrides in `.env.local`. Never commit administrator keys, OAuth tokens, or service-account credentials.

Enable **Google** and **Anonymous** in Firebase Authentication and authorize the app domains (`localhost` for development). Popups must be allowed for Google sign-in. Firestore rules restrict every collection to the authenticated owner; there is no public writable database.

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
