# Kin Rai Pai (กินไรไป)

An AI calorie tracker built around Thai food. Log a meal by photo, text or barcode, and the app works out the calories and macros against a personal daily target.

**Live app:** https://kin-rai-pai.vercel.app (sign-up is invite-only, because every AI call is paid for by the owner)

> แอปนับแคลสำหรับอาหารไทย ถ่ายรูป พิมพ์ หรือสแกนบาร์โค้ด แล้วให้ AI ช่วยคำนวณ · [คู่มือติดตั้งภาษาไทย](docs/SETUP.md)

| Today | AI review | Training | Dashboard |
|---|---|---|---|
| ![Daily calories and macros](docs/screenshots/home.jpg) | ![Checking an AI estimate before saving](docs/screenshots/review.jpg) | ![Weekly training plan](docs/screenshots/training.jpg) | ![Weekly deficit chart](docs/screenshots/dashboard.jpg) |

<sub>Screenshots use demo data.</sub>

## Features

- **Four ways to log food:** photo, free text, a searchable menu, or barcode. If a product isn't found, the AI reads its nutrition label and the app remembers it for next time.
- **Portion detail:** adjust grams per ingredient, cooking method, and raw or cooked meat weight, then recalculate.
- **Goals that adapt:** BMR, TDEE, and macro targets for losing, gaining, recomposition or maintaining. Exercise and steps raise that day's allowance.
- **"What can I eat to hit my protein?"** Tap a macro to see foods and amounts that fill the gap.
- **Training:** weekly splits generated from the days you train, set logging, and estimated one-rep max.
- **Dashboard:** weekly deficit against plan, weight trend, and optional AI coaching.
- **Installable:** works as a PWA, and as an Android app through a Trusted Web Activity.

## How it works

```mermaid
flowchart LR
  A[Browser / Android app] -->|httpOnly session cookie| B[Next.js API routes on Vercel]
  B -->|photo or text| C[Claude]
  C -->|food IDs and grams| B
  B -->|user's own token, RLS enforced| D[(Supabase Postgres)]
  B -->|barcode| E[Open Food Facts]
```

**The model identifies food; code does the maths.** Claude returns structured output with food IDs and gram weights, and the app calculates calories from its own food table. The same meal gives the same numbers every time. The model only supplies nutrition values when nothing in the table matches.

## Security

- **Data isolation in the database.** Queries run with the signed-in user's token, and Postgres Row Level Security limits each user to their own rows, even if the application code has a bug.
- **Sessions** are kept in `httpOnly`, `SameSite=Strict` cookies, out of reach of page scripts.
- **Brute-force lockout** per IP address, per account, and across the whole system.
- **Rate limits and daily AI quotas** per user and in total. Counters live in Postgres, so they hold across serverless instances.
- **Request checks:** schema validation, size limits, and same-origin enforcement.
- **Headers:** Content Security Policy, HSTS, and frame protection.

## Tech stack

| Area | Tools |
|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript, plain CSS |
| AI | Claude API with structured outputs and prompt caching |
| Data and auth | Supabase (Postgres, Auth, Row Level Security) |
| Barcode | ZXing, Open Food Facts |
| Mobile | PWA with a service worker, Bubblewrap for Android |
| Hosting | Vercel |

## Project structure

```
app/            Screens and components
app/api/        API routes: analyze, label, barcode, coach, data, auth
lib/            Food table, energy and macro formulas, training plans
lib/server/     Sessions, rate limiting, database access
supabase/       Schema, RLS policies, rate-limit function
android/        Trusted Web Activity project
```

## Running it yourself

You need Node.js 20.9+, a Claude API key and a free Supabase project.

```bash
npm install
cp .env.local.example .env.local   # then fill in the values
npm run dev
```

The SQL to run and the deployment steps are in [docs/SETUP.md](docs/SETUP.md) (Thai).

## Notes

- Calorie and macro figures are estimates, not medical advice.
- Exercise videos are by [MoveKit](https://movekit.com), used with the owner's permission; please don't reuse them without asking MoveKit. Fallback images come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), and product data from [Open Food Facts](https://world.openfoodfacts.org).
