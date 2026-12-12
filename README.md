# Perfirma

SOX data governance on the company's own sources of truth. Master data comes in from the company's systems. Scope, flowcharts, the RCM, the IT landscape, service organisations, input data and AI in controls are built on it. Every prepared record is approved by someone other than the person who prepared it.

- Architecture, schema, API and UI: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Design it follows: [data governance strategy](https://claude.ai/artifact/75UD4xWXLi9GxnUbVrY8PG) · [platform flow](https://claude.ai/artifact/VmxceSLQoi47nd2vudEaHr)

Stack: Next.js 15 (App Router) on Vercel · Supabase (Postgres, Auth, row-level security) · TypeScript · zod · SheetJS · vitest.

## Set up

1. **Database.** In Supabase, open **SQL Editor**. For a new project, run `supabase/setup_all.sql`. For an existing project, run only the migrations it hasn't had yet, in order (the latest is `0006_overall_view.sql`).
2. **Auth.** In Supabase, open **Authentication → URL Configuration**. Set the Site URL to the Vercel address, and add `https://<your-vercel-domain>/auth/callback` (and `http://localhost:3000/auth/callback`) to the redirect URLs. Keep email confirmation on: invitations rely on confirmed emails.
3. **Environment.** In Vercel, open **Settings → Environment Variables** and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. For local work, copy `.env.example` to `.env.local`.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run typecheck
```

Database tests use a local Postgres 17. Apply `supabase/tests/00_supabase_stub.sql`, then the migrations, then `supabase/tests/scenarios.sql`. Each scenario prints `PASS n`.

## First use

1. Create an account, then a company. You are its administrator.
2. Under **Master data**, load the group structure, the FSLI matrix, the directory and the RCM extract. Check each file, then load it.
3. Each control owner confirms their control under **RCM → RCM inventory**. Each IT owner completes the drafts under **IT landscape**. Control workflows open from each control.
4. Under **Settings**, invite people with a role and choose the segregation-of-duties mode. The product starts with the core centres; add-ons are built but not on offer (`OFFERED_ADD_ONS` in `src/lib/domain/centres.ts`).
5. Under **Governance**, run the integrity checks and read the reports.
