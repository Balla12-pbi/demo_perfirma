# Perfirma, a clickable demo

A static version of Perfirma's completed AR-REC-01 example pages, for showing clients. It has no login, no database and is never deployed to production.

- `app.tsx` holds the pages: the real components with the example data, routed on `#names`.
- `shims/` replaces Next.js links and navigation, so the platform's own sidebar (`Nav`) works in the demo, with the View and "See it as" switches. App paths map to demo pages in `routes.ts`; links to pages outside the demo show a short notice.
- `sh demo/build.sh` builds `demo/dist` (index.html and app.js). That is what gets published as the "Perfirma demo" claude.ai artifact.

## The platform's own pages, with no backend

Pages the demo has not drawn itself (the Governance Centre's areas, Analytics & Strategy, service organisations, the data inventory, My tasks, Set-up and "Build your own" dashboards) are the platform's own server pages from `src/app`, run in the browser:

- `fixture/build.js` turns the example company's files (`samples/example`) into `fixture/org.json`, in the shape the database holds. Each record's id is a UUID made from its reference, so it is the same each build.
- `backend/db.ts` stands in for Supabase: the example company in memory, answering the same calls. `demo/tsconfig.json` points `@/lib/supabase/server` and `/client` at it, and email and notifications at `backend/email.ts` and `backend/notify.ts`, which send nothing.
- `backend/api.ts` runs the platform's API route handlers for `fetch('/api/…')`. The routes that use AI or stored files are left out.
- `real.tsx` maps app paths (`#/monitoring`) to the pages, awaits them, and resolves any async components inside, as the server would.

Anything a person changes is kept until the page reloads, and a note says nothing is saved.
