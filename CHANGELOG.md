# Changelog

All notable changes to **ScoutCare PH** are documented in this file using Semantic Versioning.

## [1.6.1] - Guardian SMS Routing Fix, Clean Explore & Trail Logbook Redesign
### Fixed
- **Completed Trails Safe Return SMS & Android 14 Intents (`AndroidManifest.xml`, `TrailService.js`, `TrailVM.js`, `EmergencyVM.js`):** Added `<queries>` intent declarations for `sms:`, `smsto:`, and `tel:` on Android 11–14+, added `TrailService.resolveGuardianContact()` to resolve linked Guardian phone numbers automatically, and wired a reliable **Text Guardian** compose/copy sheet with inline phone-number editing for Completed Trails and Active Hikes.
- **Explore Filter Clutter (`ExpeditionMapVM.js`):** Hid destination/province/category filter boxes when viewing Transport Budget and Permits tabs, and hid the unused Category selector on the Jamboree Venues tab.

### Changed
- **Clearer Trail Logbook & Grouped Trails (`TrailVM.js`):** Grouped all 78 Visayas sites by Province (`<optgroup>`), replaced `"Where the Trail I Go"` with `"Trail Logbook & Safety"`, moved CSV/GPX/Import tools cleanly into Completed Trails, and added 1-tap App & APK Share Links (`ProfileVM.shareAppLinks()`).

## [1.6.0] - 5-Stage Expedition Lifecycle, Compact FA/Kit/Meds Redesign & Deep Bug Fixes
### Added
- **5-Stage Scout–Guardian–Captain Expedition Lifecycle (`TrailService.js`, `state.js`, `DashboardVM.js`, `TrailVM.js`):** Implemented full unified tracking across **Ready for Camp**, **On Expedition**, **At Checkpoint**, **Overdue**, and **Safely Returned**:
  - **Scout:** Sees Readiness %, Active Hike, 1-tap Checkpoints + Checkpoint/Safe Return SMS, Overdue warnings, and Completion history.
  - **Guardian:** Sees live Readiness %, Expedition Location & Latest Checkpoint Arrival, Auto Overdue Alert Banner, and Returned Summary for linked Scouts.
  - **Captain / Scout Leader:** Sees per-Scout Eligibility badges, Authorized Routes, Checkpoint Arrivals, Troop-Wide Overdue Alerts, and PIN-protected **`🏁 Confirm Return`** roster close-out (`markLeaderRosterReturn()`).
- **Interactive App Totals Explorer (`ProfileVM.js`):** Added live clickable 12-tile **"What's Inside ScoutCare PH (Live Totals)"** dashboard & modal explorer.

### Changed (Compact Above-the-Fold UI Redesign)
- **Compact First Aid (`FirstAidVM.js`):** Replaced stacked tall lesson walls with horizontal quick-pick Lesson Chips and compact **Steps / When 911 / Do & Don't** sub-tabs so lessons & quizzes fit comfortably on phone screens.
- **Compact Kit & Patrol Gear (`KitVM.js`):** Added single slim readiness card, collapsible 1-line Medical Officer Policy `<details>`, inline +/- stock steppers, scannable 2-row cards with expandable `ℹ️ Info / ▾ Log` drawers, and added Patrol Gear Delete (`confirmDeleteGear`).
- **Compact Medicine Reminders (`MedicineVM.js`):** Unified Adherence & Alarm card with a compact overdose safety ribbon and above-the-fold today's doses list.

### Fixed
- **30 Jamboree Candidate Venues Startup Crash (`visayasDirectory.js`, `TrailService.js`, `TrailVM.js`):** Added `getAnyTrailTargetById()` + province coordinates fallback so starting hikes or checking weather for any of the 78 sites succeeds cleanly.
- **45+ Unstyled CSS Classes & Patrol Gear Search Icon Overlap (`styles.css`):** Added missing spacing, flex, dose-card, incident, quiz, video, badge, and `.search-box .input-search` padding styles.
- **Non-Blocking Backup Error (`app.js`):** Replaced native blocking `alert()` on JSON backup error with `App.showToast(..., 'danger')`.

## [1.5.1] - Bug Fixes, Per-Scout Consent Sync & Responsive UI Polish
### Fixed
- **SVG Island-to-Dropdown Province Sync (`ExpeditionMapVM.js`):** Fixed broken element lookup (`exp-province-select`) so tapping Visayas islands on the offline SVG map keeps the Province filter dropdown synchronized and escapes destination labels safely.
- **Per-Scout Vault Camp Consent & Leader Check-In (`state.js`, `DashboardVM.js`, `ProfileVM.js`):** Signing/revoking Camp Consent or Leader Camp Check-In now persists directly to the selected Scout's offline vault cleanly, with Manila (`UTC+8`) expiration checks enforced consistently on Scout, Guardian, and Leader screens.
- **Lesson Quiz Badge & Select Display (`FirstAidVM.js`):** Fixed missing `sourceLesson.badge` lookup (`undefined` icon) and added the active lesson quiz option inside `#quiz-topic-select`.
- **XSS Attribute Escaping & Date Fallbacks (`KitVM.js`, `TodoVM.js`, `IncidentsVM.js`, `EmergencyVM.js`, `AuthService.js`):** Escaped form/list inputs across Kit & To-Do modals, replaced stale hardcoded dates with PH campout/today dates, preserved custom To-Do assignees, added Guardian phone pre-fill in Emergency SMS links, and synced extra profile fields to `AuthService`.

### Changed (UI/UX Redesign Polish)
- **Bottom Sheet Ergonomics & Multi-Line Safety Toasts (`styles.css`):** Expanded mobile bottom sheets from `48dvh` to `78dvh` so forms never feel cramped on phones like Infinix GT 20 Pro, and wrapped safety toast text instead of truncating overdose alerts.
- **Light Forest Chrome & 6-Tile Quick Camp Tools (`styles.css`, `DashboardVM.js`):** Added full Light Mode styling for headers/bottom navigation, refined active tab pill indicators and user avatar hero greeting, added keyboard `[role="button"]` activation (`app.js`), and surfaced all core tools (including To-Do Checklist, 10 Essentials & Training Videos) directly on Mobile Home.
- **Cleaner Auth & Dead Markup Cleanup (`index.html`, `AuthVM.js`, `sw.js`):** Removed unreachable duplicate welcome/role sections in `index.html`, updated badge to `v1.5.1`, and bumped Service Worker cache to `scoutcare-ph-v11`.

## [1.5.0] - Friendly 6-Tab Redesign, Bug Fixes & 3-Role Safety Ecosystem
### Added
- **Friendly 6-Tab Navigation & Role-Aware Dashboard (`index.html`, `app.js`, `DashboardVM.js`):** Consolidated mobile navigation into 6 comfortable tabs (`Home | Explore | First Aid | Kit | Meds | Profile`) merging Map & Trail Logbook under `Explore`; simplified Home with role-specific Scout, Guardian (multi-Scout switcher), and Leader overviews plus one compact Camp Readiness card.
- **3-Way Camp Consent & Expiring Offline Consent QR (`state.js`, `DashboardVM.js`, `ProfileVM.js`):** Guardians sign & revoke camp consent with PIN verification generating an offline Consent QR (`MEDS:YES/NO` only — never exposing private medicine names), and Leaders check Scouts in on the Troop Roster using Troop Join Codes.
- **Lost Scout Mode, Confirmed SOS & SMS Status (`EmergencyVM.js`, `IncidentsVM.js`, `TrailVM.js`):** Added accidental-tap SOS confirmation, offline Lost Scout activation (capturing GPS, accuracy, and battery % via Battery API where supported) with Leader PIN resolution, pre-filled Start/Safe-Return/Incident SMS templates with honest `Pending / Sent / Failed` tracking, and Parent Acknowledgment on dose & incident logs.
- **GPX Import/Export, Open-Meteo Trail Weather & Security Audit Log (`TrailService.js`, `TrailVM.js`, `AuthService.js`, `ProfileVM.js`):** Added `.gpx` export/import, Planned vs. Actual GPS markers + labeled waypoints/legend on offline SVG map, live Open-Meteo weather warnings when online (honest offline message otherwise), 5-attempt PIN rate limiting, and local security activity logs.

### Fixed
- **Custom Troop Leader PIN Isolation (`AuthService.js`):** Demo Leader PIN (`1936`) can no longer unlock custom non-demo troops.
- **Complete Quartermaster PIN Guard (`KitVM.js`):** All Patrol Gear actions (`+`/`−` stock steppers, Borrow, Return, Add Gear, Condition update) now enforce Leader PIN.
- **Scout Recovery PIN (`AuthVM.js`, `AuthService.js`):** Added optional 4–6 digit Recovery PIN during Scout registration for consistent numeric PIN prompts.
- **Live 30s Overdue Return Timer (`TrailVM.js`):** Auto-refreshes hike countdown and triggers single non-duplicate overdue alerts/vibration even when returning from background.
- **Accurate Trail Distance & Discard Action (`TrailService.js`, `TrailVM.js`):** Removed estimated `plannedHours × 1.4` km inflation in favor of a Confirm Safely Back dialog (true GPS km + editable distance + Discard Hike).

## [1.4.0] - Offline-First Multi-Account & Trail Logbook
### Added
- **Offline Multi-Account Auth (`CryptoService.js`, `AuthService.js`, `AuthVM.js`):** Full registration and login for Scout, Parent/Guardian, and Scout Leader roles using Web Crypto **SHA-256** salted credential hashes (zero plain-text passwords/PINs stored), plus `"Try Sample Troop 101 Demo"` and offline Emergency SOS bypass.
- **Complete Per-User Data Isolation (`storage.js`, `state.js`):** Every account receives an isolated local vault (`scoutcare_ph_vault_v4_<id>`) covering profile, medicines, dose history, checklists, emergency contacts, trails, waypoints, notifications, and settings, with optional session auto-lock timeout.
- **Role PIN Protection Gates (`AuthService.js`, `MedicineVM.js`, `ProfileVM.js`, `DashboardVM.js`, `KitVM.js`, `IncidentsVM.js`):** Guardian PIN required to add/edit/delete medicines, view medication history, and edit emergency contacts; Leader PIN required to view troop management, edit quartermaster stock, and approve incident reports.
- **Offline Trail Logbook — Where the Trail I Go (`TrailService.js`, `TrailVM.js`):** Start Existing (78 Visayas sites) or Custom trails; one-tap 6-stage status progression (`Started Trailhead` → `Reached Camp` → `Water Refill` → `Summit` → `Turnaround` → `Safely Back`); battery-friendly periodic GPS breadcrumbs plotted on an offline SVG breadcrumb map; custom hazard/water/signal waypoints; overdue return timer with `"I'm Safe"` check-in or pre-filled SOS SMS (`sms:`) generator; and completed hike totals (`km`, `hrs`, CSV & Print).

## [1.3.0] - Native Android APK Packaging (`ph.scoutcare.app`)
### Added
- **Capacitor 6 Native Android Project (`android/`):** Packaged ScoutCare PH as a 100% offline installable Android 14 (API 34) APK tuned for the **Infinix GT 20 Pro** (`viewport-fit=cover`, safe-area header/bottom-nav padding, and `#0D3B2E` native status bar).
- **Native Android Bridge (`js/app.js`, `js/viewmodels/MedicineVM.js`):** Handles Android hardware/gesture Back button cleanly, uses Capacitor `Haptics` + `LocalNotifications` channel (`scoutcare-meds`) for native medicine dose alerts (`POST_NOTIFICATIONS` / `SCHEDULE_EXACT_ALARM`), and hides browser PWA prompts inside the APK.
- **Automated Cloud APK Build & Release (`.github/workflows/build-android-apk.yml`):** Compiles a ready-to-install `ScoutCare-PH.apk` via GitHub Actions on every release tag (`v*`) and publishes it directly to GitHub Releases.
- **In-App APK Download & Phone QR (`ProfileVM.js`, `app.js`):** Added one-tap `ScoutCare-PH.apk` download and offline scan-to-phone QR code in Settings while keeping Vercel PWA hosting strictly static via `.vercelignore`.
- **High-Res Adaptive App Icons (`scripts/generate-icons.js`):** Fixed `assets/icon-512.png` to true `512×512` and generated crisp Android adaptive icons & dark forest splash screens (`74` generated assets).

## [1.2.2] - Phone UX, Toasts & Bug-Fix Patch (`main`)
### Fixed
- **Non-Stacking Material Snackbar (`js/app.js`, `styles.css`):** Replaced stacking toast banners with a single compact, auto-dismissing snackbar pill (`2.4s`) and auto-cleared open modals on route changes so rapid taps never cover the screen.
- **Phone-Friendly Compact Bottom-Sheet Modals (`styles.css`, `KitVM.js`):** Capped mobile bottom-sheet dialogs at `48dvh`, compacted modal spacing/grids (e.g. **Add Quartermaster Gear** & **Borrow** modals fit cleanly in two rows without covering the upper half of phone screens), and raised `.modal-overlay` (`z-index: 2000`) & `.floating-banner-card` (`z-index: 1900`) above Leaflet map controls.
- **Patrol Gear Search (`KitVM.js`):** Added debounced live search input inside the Patrol Gear tab with partial grid rendering so typing never closes the mobile keyboard.
- **Expedition Province Sync & Non-Blocking Map (`ExpeditionMapVM.js`, `index.html`):** Auto-switches destination spotlight & pans Leaflet when filtering by province, syncs `#expedition-province-filter` with SVG island clicks, and loads external Leaflet CSS/JS asynchronously so weak cellular signal never delays app boot.
- **Lesson-Specific Quizzes (`FirstAidVM.js`):** "Take Lesson Quiz" from Lessons 1–10 now opens the matching lesson quiz questions instead of overwriting all lessons with generic First Aid questions, plus keyboard Enter/Space support on quiz options and Dashboard Expedition card.
- **Dynamic Leader SOS & Priority ICE QR (`EmergencyVM.js`, `ProfileVM.js`):** SOS Leader dial now reads dynamically from `state.users` (`role === 'leader'`), and ICE QR payloads place `SOS:` & `BLOOD:` first so 106-char QR capacity never truncates emergency phone numbers.
- **12h AM/PM & Manila Time Support (`MedicineVM.js`):** Accepts both 24h (`20:00`) and 12h AM/PM (`10:20 AM`, `2:30 PM`) dose times and standardizes reminder checks to UTC+8 (`Asia/Manila`).
- **Light Theme Contrast (`styles.css`, `DashboardVM.js`):** Fixed low-contrast yellow/mint/slate text on Expedition cards, permit badges, suitability pills, and Dashboard spotlight tags when using Light Mode.

## [1.2.1] - Troop 101-BSP Bohol Roster
- Updated active Troop 101-BSP accounts for Rey Gerald Timaan (Scout), Mary Grace Timaan (Guardian), and Rochel Agad (Scoutmaster).

## [1.2.0] - Phase 2 (`feature/phase2-scouting-suite`)
### Added
- **Pure-JS 100% Offline QR Generator (`js/qr.js`):** Real ISO/IEC 18004 SVG QR codes rendered offline with zero internet dependencies.
- **Printable Scout Medical + ICE Card (`ProfileVM.js`):** Displays Scout name, avatar/photo, offline scannable QR code, blood type, allergies, medical conditions, prescribed medicines (privacy-aware), guardian & emergency contacts, and BSP troop number with working **Print**, **Download PDF**, and **Share**.
- **Medicine Alarm & Safe Snooze Upgrade (`MedicineVM.js`):** Auto-schedule repeat interval helper (6h/8h/12h/24h), Web `Notification` API (respecting lock-screen masking), Android vibration, alarm chime, and interactive alarm popup with **Mark as Taken** & **Snooze 15 min** (preserving all 5 overdose safety guardrails).
- **Quartermaster Patrol Gear Inventory (`KitVM.js` & `state.js`):** New Patrol Gear tab tracking **Camping**, **Navigation**, and **Food** equipment alongside **Medical** supplies—showing current stock, minimum stock, remaining margin, low-stock alerts, assigned scout, return date, borrow history logs, and QR tags.
- **10-Topic Randomized Quiz Bank (`js/data/quizBank.js`):** 100 total Scout questions (10 per topic across First Aid, Leave No Trace, Fire Safety, Knot Tying, Emergency Signals, Camping Ethics, BSP Rules, Leadership, Outdoor Survival, and Map Reading) with shuffled questions and shuffled answer options every attempt.
- **Complete Bilingual Support (`js/i18n.js`):** Live English ↔ Filipino switching across Expedition Map, Transport Calculator, Permits, Patrol Inventory, ICE Card, Quiz, Reports, and Sidebar.

## [1.1.0] - 2026-12-02 (Live on `main`)
### Fixed
- **Service Worker (`sw.js`):** Switched from Cache-First (`v3`) to Network-First with Offline Cache Fallback (`v4`) and automatic purge of old caches.
- **Update Detection (`app.js`):** Added Service Worker deployment listener with a "New Version Available" confirmation prompt before refreshing.
- **Expedition Campout Sync (`ExpeditionMapVM.js`):** Fixed `campoutInfo.title` and `scoutState.addTodo()` synchronization, Leaflet container re-initialization, and automatic `tileerror` offline SVG fallback.
- **Search & Calculator Focus Loss:** Added `250ms` debouncing and partial DOM rendering across Expedition Search, Transport Calculator, First-Aid Kit Search, and Camping To-Do Search so inputs never lose focus or close mobile keyboards while typing.
- **Jamboree Filter:** Wired Province and Search filters to the 30 Candidate Scout Jamboree Venues tab.

### Added
- **Responsive Desktop & Tablet Dashboard:** Replaced forced simulated phone frame on desktop (`>= 1024px`) with a full-width multi-column web dashboard and persistent Sidebar, while optimizing mobile (`< 768px`) for tall 6.78" Android phones (Infinix GT 20 Pro baseline).
- **Bottom-Sheet Modals:** Upgraded modals into thumb-friendly bottom sheets on mobile (`< 768px`) and compact floating cards on desktop.
- **Android PWA Install Banner:** Dismissible prompt offering one-tap offline installation on Android / Chrome / Edge.
- **Public Demo Mode Clarity Badge:** Displays Sample Troop 101 Data indicator (`Juan dela Cruz`, `Maria dela Cruz`, Demo PIN `1936`).
- **XSS Input Sanitization (`js/sanitizer.js`):** Escapes and sanitizes all user-supplied text before rendering into DOM templates.
- **Repository Health:** Added MIT `LICENSE`, `CHANGELOG.md`, and GitHub Actions CI syntax check.

## [1.0.0] - 2026-11-27
### Added
- Initial release of **ScoutCare PH** MVVM Glassmorphism PWA with Philippine Boy Scouts (BSP) First-Aid Kit (30 items), Medicine Reminders with 5-Point Overdose Guardrails, PAGASA Heat Index & Hazards, 52 Camping Tasks, 10 Offline Lessons & Quizzes, Bilingual ENG/FIL support, and the **Visayas Scout Expedition Map** (48 main destinations + 30 Jamboree candidate venues).
