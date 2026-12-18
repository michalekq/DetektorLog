# Project memory

## Product intent & audience

- **DetektorLog** — mobile-first web app for metal detectorists, Polish-language UI.
- Core flows: log finds (photo, voice note now 60s, VDI 0–99, depth cm, terrain, text note, auto timestamp), browse/search/filter collection with edit/delete, map view, statistics, pricing/packages view.
- Five bottom-nav tabs: Dodaj, Kolekcja, Mapa miejscówek, Statystyki, PAKIETY (gold tab, crown icon, opens pricing from anywhere); plus a "Narzędzia" tab (WKZ applications, owner consents, conservation guide).
- Removed modules (per user request): events calendar ("Kalendarz zlotów"), AI item recognition, PDF export button in Kolekcja.
- Privacy remains a headline feature: lock banner on every screen; all data stays local.

## Brand personality & voice

- Outdoorsy, trustworthy hobby tool; Polish diacritics must render correctly everywhere (UTF-8, incl. generated PDFs); premium/luxury accent for PRO+ branding (gold); dark luxury styling for shareable postcards.

## Visual design & UX direction

- High-contrast, sunlight-readable; dark buttons, dark green + amber accents; gold reserved for PRO/premium elements (PAKIETY tab, padlocks, pricing, "Podgląd – dostępne w PRO+" badges).
- Bottom tab nav, mobile-first.
- **VDI slider**: thick multicolor gradient track (steel/gray → orange → gold → emerald → blue), large gold handle; hints include militaria ranges (0–15 żelazo/militaria, 16–35 folia/złoto, 36–60 brąz/mosiądz/łuski, 61–85 miedź/srebro/monety, 86–99 duże srebro).
- Collection: find cards (photo, name, date, VDI badge, voice play); detail slide-up sheet with edit, two-tap delete, video playback.
- Map: Leaflet/OSM, amber pins; compass card ("Powrót do auta") with rotating gold arrow, distance m/km, coordinates; interactive offline-area selection rectangle; old-map overlay (PRO+) with 0–100% opacity slider and move/scale buttons.
- Tools preview pattern for START/PRO: fields dimmed with gold "Podgląd" badge; clicking generation routes to pricing; conservation guide open to all tiers.

## Decisions, constraints & rationale

- Vite + React, JSX, Tailwind, lucide-react icons, `@/` alias (per `.bolt/prompt`); Leaflet + react-leaflet for mapping.
- **Plan tiers replace boolean PRO**: `detektorlog.plan` = free/start/pro/proplus in localStorage; central `src/lib/plans.ts` with `hasFeature(feature)` + photo-quota logic; all views read via `useLicense` (`unlockPro(planId)`).
- Quotas: START 30 photos/month, PRO 90 photos/3 months, PRO+ 200 photos/6 months. Photo counting = finds with photos created since plan start (approximation; multi-photo finds count once).
- Feature gating: START — add finds, 60s voice, compass, offline download; PRO — + video, postcards (FB), GPS track, cadastral layer (GUGiK WMS `dzialki`), zone alerts; PRO+ — + old-map overlay, full Narzędzia access.
- Test panel in settings to switch plans without payment (user-requested for testing).
- Photos, voice notes, videos, offline map tiles in IndexedDB; other data in localStorage; no secrets stored.
- PDF generation (WKZ/owner consent) uses Roboto TTF from CDN for Polish diacritics; on font-load failure, falls back to de-accented text rather than broken glyphs.
- Offline map mode: explicit "Zaznacz obszar" button → rectangle selection → download tiles (zooms 13–15) to local storage.
- Zone alerts (GDOŚ protected areas): vibration + sound on entry.
- GUGiK WMS confirmed working; GDOŚ WMS wired per official spec (`gdos_int:ParkiNarodowe`, `gdos_int:Rezerwaty`) but server blocks automated verification — needs in-browser confirmation.

## Open questions & assumptions

- GDOŚ WMS layer unconfirmed in a real browser (server WAF blocked automated checks).
- Voice notes now 60s for all tiers (moved out of PRO-only); old memory said 15s PRO-gated — superseded.
- Payments/subscriptions still presentational; test panel substitutes real billing.
- Photo quota counts finds-with-photo, not individual photos; multi-photo-per-find support pending refinement.
- GPS, compass sensor (deviceorientation), camera, mic, video capture untested on real devices; iOS orientation-permission flow unverified.
- No general export/backup of local data (only PRO+ document generation); clearing storage loses finds.
- Single-user, no accounts/sync; offline tiles + local finds, but base map tiles normally need network.