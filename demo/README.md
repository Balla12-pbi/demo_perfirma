# Perfirma, a clickable demo

A static version of Perfirma's completed AR-REC-01 example pages, for showing clients. It has no login, no database and is never deployed to production.

- `app.tsx` holds the pages: the real components with the example data, routed on `#names`.
- `shims/` replaces Next.js links and navigation, so the platform's own sidebar (`Nav`) works in the demo, with the View and "See it as" switches. App paths map to demo pages in `routes.ts`; links to pages outside the demo show a short notice.
- `sh demo/build.sh` builds `demo/dist` (index.html and app.js). That is what gets published as the "Perfirma demo" claude.ai artifact.
