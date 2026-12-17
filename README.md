# Glam

Glam connects people with hairdressers, barbers, manicurists and makeup artists, for appointments at home or at the professional's location.

It started as my final project (TCC) for the IT technical course at Colégio Nossa Senhora de Lourdes (August to December 2024), built with HTML, CSS, JavaScript and Bootstrap. In December 2026 I rebuilt the whole front end in TypeScript, keeping the original look: the dark theme, the gray and gold palette and the Inter typeface.

## Features

- Directory of 40 professionals across four categories, with search, a filter by service location and sorting by rating or price.
- Professional profile with rating, average price, service locations, address and services.
- Booking flow: choose the service, the day on a calendar (past days are disabled), an available time slot and the location. For home appointments, the address is filled in from the Brazilian postal code (ViaCEP), with manual entry when the lookup fails.
- Sign-up with field-level validation (CPF check digits, phone, email and password confirmation, minimum age), login, and an account area with upcoming appointments, history and cancellation.
- Responsive from 320 px, keyboard accessible, with visible focus and labelled fields.

There is no backend yet. Accounts and appointments are a working demonstration stored only in the browser (`localStorage`): passwords are kept as a salted SHA-256 hash, and CPF and card data are never stored. Professionals, ratings and prices are fictional. The data layer lives in `src/services/` and exposes async functions, so a real API can replace it without touching the pages.

## Stack

- Vite, React 19, TypeScript (strict) and React Router
- Vitest and Testing Library
- ESLint
- Deployed on Vercel

## Run locally

```bash
git clone https://github.com/vitorrampazzi/Glam.git
cd Glam
npm install
npm run dev
```

Quality checks:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Project structure

| Path | Purpose |
| --- | --- |
| `src/pages/` | One component per route, each with its own stylesheet |
| `src/components/` | Layout, header, footer, calendar, address fields, cards and icons |
| `src/services/` | Catalog, demo authentication, bookings and ViaCEP lookup |
| `src/lib/` | Formatting, validation, input masks, calendar and storage helpers |
| `src/data/` | Categories and the demonstration professionals |
| `src/styles/` | Design tokens (the original palette), base styles and shared components |
| `docs/harness/` | Project context, rules, workflow, roles, briefs and delivery reports |

## Credits

Original project team: Vitor Longaretti (UX Writing), Vitor Rampazzi (Coding) and Gabriel Gomes (Web Design).
