# Changelog

All notable changes to **ScoutCare PH** are documented in this file using Semantic Versioning.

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
