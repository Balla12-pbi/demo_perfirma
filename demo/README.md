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

## The 1st line view

Switching the View to "1st line · Control owner" signs you in as Alex Patel, who prepares AR-REC-01. "See it as" lists everyone in the example, 2nd line and 1st line, and signs you in as them in their own view; "Myself" is Lee Carter, the SOX lead, in the 2nd line. The 1st line's pages are the platform's own: the home dashboard, My controls, Flowcharts, Build with the assistant, Confirm controls, IT systems, reports and AI agents, Tasks and GuideMate. AR-REC-01, FC-019, the ERP and AI-003 open the demo's worked example pages; every other record opens its own page.

`backend/db.ts` answers the database functions these pages call to act: who may prepare or review a control, saving and signing a period (prepare, review, send back), confirming a control and asking a question. So Alex can confirm December's AR-REC-01 and Tom Hale can then sign it off, for the visit.
