# Changelog

All notable changes to **ScoutCare PH** are documented in this file using Semantic Versioning.

## [1.1.0] - Phase 1 (In Progress — `feature/phase1-pwa-desktop`)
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
