# Perfirma demo: notes for Claude Code

This repo is the **clickable demo** of Perfirma, a SOX data governance platform, used for showing clients. It is a copy: the real platform lives in a separate repo, and nothing here changes it. `demo/README.md` explains how the demo is put together; read it before changing anything under `demo/`.

## What it is, and what it must never do

- A static site, with no login and no database. `demo/backend/` stands in for Supabase with the example company in memory; anything a person changes lasts until the page reloads.
- It is never deployed to production. Vercel (project "demoperfirma") builds it from `main` with `sh demo/build.sh` and serves `demo/dist`. **Every push to `main` changes the live demo**, so work on a branch and open a pull request; Vercel gives each branch its own preview link.
- It never sends email or notifications. `demo/backend/email.ts` and `notify.ts` send nothing; keep it that way.
- No secrets in the repo, ever. `.env.example` holds placeholders only, and real keys stay in Vercel's settings. Don't add API keys, passwords or tokens to any file, and don't ask the person you're working with to paste one into the chat.

## Where things are

| What | Where |
|---|---|
| The demo's pages, the View and "See it as" switches, the people list | `demo/app.tsx` |
| The 2nd line home (the control framework map, its way-in animation) | `demo/Home.tsx`, `demo/home.css` |
| The 1st line home (the control owner's workspace, plain JS) | `demo/ownerHome.html` |
| The worked AR-REC-01 workflow page | `demo/workflow.html` |
| Which app paths open which demo pages | `demo/routes.ts`, `demo/real.tsx` |
| The example company (people, controls, systems, reports, AI uses) | `demo/fixture/org.json` |
| The in-memory database the pages call | `demo/backend/db.ts` |
| The platform's own components and pages, used by the demo | `src/` (the demo's own copy) |

The example company is fictional. The control owner of AR-REC-01 is Beyonce Zed (`bz`, the 1st line's default "See it as"); Maya Reed and Lee Carter are in the 2nd line.

## Checking a change

Run all three before committing:

```bash
npx tsc --noEmit -p demo/tsconfig.json 2>&1 | grep "demo/"   # no output means no errors in demo/
sh demo/build.sh                                              # builds demo/dist
npx vitest run                                                # unit tests; all must pass
```

The type check reports some older errors under `src/` that have nothing to do with the demo; only errors in `demo/` matter.

Then look at the change in a browser: serve `demo/dist` (for example `npx serve demo/dist`) and open the page you changed. Try it as more than one person with "See it as", and in both Views where it applies.

## How we work

- Commit only when the unit tests pass. One change per commit, with a message that says what changed for the person using the demo.
- Work on a branch and open a pull request; the repo owner reviews the Vercel preview and merges. Don't push to `main` directly.
- Keep features generic (they should work for any company, not just the example), prefer the option without AI, and don't invent requirements: ask when something isn't clear.
- Keep the look: the platform's palette in `src/app/globals.css` (deep green `--brand`, warm cream backgrounds) and the Lato font.
- In the product, AI drafts and suggests; it never signs off, approves or decides. The audit log is append-only.
