# Perfirma architecture

Perfirma governs a company's SOX data by mirroring its own sources of truth, checking them, and publishing nothing without a second person's approval. This document describes the MVP: what runs where, the data model, the API, and how it grows.

## 1. System

```
Browser (Next.js pages, React)
   │  fetch /api/…  (session cookie)
   ▼
Vercel ── Next.js route handlers (Node) ── validation (zod) ── domain logic (pure TS)
   │  Supabase client acting AS THE USER (publishable key + user JWT)
   ▼
Supabase ── Postgres + row-level security ── Auth (email + password, magic link)
            triggers: approval guard · audit log · threshold → risk assessment
```

Decisions that shape everything else:

| Decision | Why |
| --- | --- |
| The server never uses a service-role key | Every query runs as the signed-in user, so row-level security is the wall between companies. A bug in a route cannot leak another company's data. |
| Approval rules live in the database | `guard_workflow()` decides who may move a record between states. The API checks first only to give a clear message. Anything that talks to the database obeys the same rules. |
| One registry describes every inventory | `src/lib/domain/resources.ts` drives the API, validation and screens. A new centre is a migration plus a registry entry, not new routes or pages. |
| Checks and reports are pure functions | `integrity.ts` and `reports.ts` take the company's data and return findings. They are unit-tested without a database. |
| Business keys are unique in the database | Duplicate control IDs, entity codes, employee IDs and account numbers are refused, not just reported. |
| No financial data | Structure, FSLIs, accounts and processes are names and identifiers only. |

## 2. File structure

```
perfirma/
├─ docs/ARCHITECTURE.md            this document
├─ supabase/
│  ├─ migrations/                  run in order in the Supabase SQL editor
│  │  ├─ 0001_tenancy.sql           companies, members, invitations, centres, role helpers, RPCs
│  │  ├─ 0002_master_data.sql       entities, FSLIs, accounts, processes, people, RCM, imports
│  │  ├─ 0003_centres.sql           scope, risk assessments, flowcharts, workflows, IT, vendors, AI, data
│  │  ├─ 0004_governance.sql        integrity exceptions, audit log, threshold trigger
│  │  └─ 0005_security.sql          approval guard, last-admin guard, row-level security
│  └─ tests/                        Supabase stand-in + 12 security/approval scenarios (local Postgres)
├─ src/
│  ├─ middleware.ts                 session refresh; sign-in required outside public pages
│  ├─ lib/
│  │  ├─ supabase/                  server, browser and middleware clients
│  │  ├─ domain/                    centres, resources registry, workflow, integrity, reports, types
│  │  ├─ import/                    Excel/CSV parsing, diff, commit
│  │  ├─ api/                       http helpers, request context, data loading, resource helpers
│  │  └─ ui/api.ts                  browser fetch helper
│  ├─ app/
│  │  ├─ api/…                      route handlers (section 4)
│  │  ├─ login, auth/callback, auth/signout
│  │  └─ app/[orgId]/[centre]/[resource]   the signed-in app
│  └─ components/                   Nav, ResourceView, ImportPanel, ScopePanel, GovernancePanel, SettingsPanel
└─ tests/                           unit tests (vitest): parsing, checks, approvals, registry, reports
```

## 3. Database schema

Every table has `org_id` and row-level security. Prepared records also carry `status` (draft, in_review, approved, archived), `prepared_by/at`, `approved_by/at`, `sod_waived` and `review_note`. A check constraint refuses an approval by the preparer unless it is marked waived.

| Area | Tables | Business key |
| --- | --- | --- |
| Tenancy | `organisations` (sod_mode, fiscal year end), `memberships` (reader, preparer, second_line, admin), `invitations`, `org_centres`, `profiles` | — |
| Master data | `entities`, `fslis`, `accounts`, `processes`, `fsli_process` (P / S / Pv), `people`, `rcm_controls`, `control_scope`, `imports` | entity code, FSLI name, account number, process name, employee ID, control ID |
| Scope and risk | `scope_cells` (FY × entity × FSLI), `scope_accounts`, `scope_years` (approval of the year's scope), `risk_assessments` | ref |
| Flowcharts | `flowcharts` (graph as JSON: nodes, edges, lanes), `flowchart_controls` | ref |
| RCM | `control_workflows` (steps, evidence), `control_dependencies` (control → system, report, interface, vendor, AI use, dataset) | control |
| IT landscape | `it_systems`, `reports` (IPE), `interfaces`; automated controls are RCM controls with nature `automated` and a `system_id` | ref |
| Service organisations | `service_orgs` (SOC 1, period, bridge letter), `cuecs` (mapped to RCM controls) | ref |
| AI in controls | `ai_uses` (agent, model, assisted step) | ref |
| Input data | `input_datasets` (feeds IPE, interface, automated control or AI) | ref |
| Governance | `integrity_exceptions` (open, accepted with reason, resolved; one row per finding), `audit_log` (append-only, written by trigger) | fingerprint |

Triggers:

- `guard_workflow`: approval rules and segregation of duties.
- `audit_row`: every insert, update and delete, with before and after values.
- `threshold_needs_assessment`: a control flagged as using a threshold gets a draft risk assessment.
- `keep_an_admin`: a company always keeps an administrator.

## 4. API

All routes return JSON. Errors are `{ error }`, with field errors under `fields`. Every route under `/api/orgs/:orgId` checks membership first.

| Method and path | Who | What |
| --- | --- | --- |
| `GET /api/health` | anyone | build and configuration check |
| `GET /api/orgs` | signed in | your companies (accepts waiting invitations) |
| `POST /api/orgs` | signed in | create a company; you become administrator |
| `GET / PATCH /api/orgs/:orgId` | member / admin | company, role, centres; settings (name, SoD mode, year end) |
| `GET / PATCH /api/orgs/:orgId/centres` | member / admin | centres; switch an add-on on or off |
| `GET / POST / PATCH / DELETE /api/orgs/:orgId/members` | member / admin | members and invitations; invite, change role, remove |
| `GET / POST /api/orgs/:orgId/r/:resource` | member / writer | list (search, status, paging); create |
| `GET / PATCH / DELETE /api/orgs/:orgId/r/:resource/:id` | member / writer | one record with the actions you may take; change; delete |
| `POST /api/orgs/:orgId/r/:resource/:id/transition` | preparer, second line | submit, approve, reject (with note), reopen, archive |
| `GET / POST /api/orgs/:orgId/imports` | member / second line | history; preview or commit an Excel/CSV load |
| `GET / PUT / POST /api/orgs/:orgId/scope` | member / second line | the year's scope; replace it; submit or approve it |
| `GET / PUT /api/orgs/:orgId/flowcharts/:id/controls` | member / preparer | the RCM controls on a flowchart |
| `GET / POST /api/orgs/:orgId/integrity` | member / second line | exceptions; run every check |
| `PATCH /api/orgs/:orgId/integrity/:id` | second line | accept with a reason, or reopen |
| `GET /api/orgs/:orgId/reports/:report` | member | coverage-gaps, data-health, rcm-drift, owner-accountability, status-by-centre |
| `GET /api/orgs/:orgId/audit` | member | the audit log, newest first |

Resources (`:resource`): entities, fslis, accounts, processes, people, controls, dependencies, control-workflows, risk-assessments, flowcharts, systems, reports, interfaces, service-orgs, cuecs, ai-uses, datasets.

## 5. UI

| Route | Purpose |
| --- | --- |
| `/login` | password, magic link, or create an account |
| `/app` | your companies; create one |
| `/app/:orgId` | overview: each centre's progress and the open exceptions |
| `/app/:orgId/:centre` | the centre: what it is for, its inventories, and its own tools (import, scope grid, governance, settings) |
| `/app/:orgId/:centre/:resource` | any inventory: search, add, edit, approve (`ResourceView`) |

The sidebar groups centres as the architecture does: inputs, platform centres, oversight. Add-ons that are switched off do not appear, and their checks do not run.

## 6. Security

- Row-level security on every table. Readers see approved records only.
- The approval guard sets who prepared and approved a record. Values sent by the caller are ignored.
- Invitation-only membership: an invitation is accepted on sign-in with the invited email. Keep email confirmation on in Supabase Auth.
- Request bodies are capped (512 KB JSON, 10 MB files) before parsing. Every body is validated, and unknown fields are refused.
- Links stored on records must be `http(s)`.
- Security headers on every response. Signing out is a form post.

## 7. The "Overall view" plan (29 Oct), as built

| Plan | Where |
| --- | --- |
| 1. Master data, with its integrity checks | Uploads under Master data. Checks: duplicate keys (refused); owner left or not found in the directory; entity in more than one segment; account under two FSLIs; FSLI with no primary process; FSLIs in the matrix vs the 10-K / 10-Q / 20-F (`filed_fslis`); RCM refresh differences (RCM drift report) |
| 2. Platform structure: the company chooses its centres; prep and reviewer | Set-up guide (`/app/:orgId/setup`): centres, SoD mode, then the order of work for the centres chosen (`lib/domain/setup.ts`) |
| 4. Scoping by segment, entity, FSLI, account | Scope grid with segment / region / country picks and accounts, or a scoping file. Published through approval. Gaps are flagged by the checks and the coverage report |
| 5. Flowcharts | Swimlane diagram (`/app/:orgId/chart/:id`). Each team signs its lane for the current version, and a change starts a new version. "Add them as drafts" fills the IT, AI and service organisation inventories and links the RCM controls. A worked example has 3 sub-processes by 3 teams |
| 6. RCM and control workflows | RCM inventory; control workflows as an optional add-on inside RCM |
| 7. IT landscape | A report or interface cannot be approved before its system is validated (database trigger) |
| 8–10. AI in controls, service organisations, input data | Inventories, as add-ons |
| 11. Governance | Overall status, data maintenance (loads), integrity checks, cross-centre insights (system impact), communication centre (`messages`, by audience) |

New in `0006_overall_view.sql`: `rcm_controls.owner_ref`, `organisations.setup_completed_at`, `filed_fslis`, `flowchart_signoffs`, `messages`, `message_reads`, the version trigger on flowcharts and the validated-system trigger.

New API routes:
- `GET/POST /api/orgs/:orgId/setup`
- `POST /api/orgs/:orgId/flowcharts/example`
- `GET/POST/DELETE /api/orgs/:orgId/flowcharts/:id/signoffs`
- `POST /api/orgs/:orgId/flowcharts/:id/populate`
- `GET/POST/PATCH /api/orgs/:orgId/messages`
- `kind=scoping` on imports
- `system-impact` report

## 8. Growing it

| When | Do |
| --- | --- |
| A new centre | Add a migration (table with `org_id`, approval columns, guard and audit triggers, policies), a registry entry and any checks. Routes and screens follow. |
| Live GRC / AD / ERP connections | A scheduled job (Vercel Cron or Supabase Edge Function) calls the same `preview` and `commit` used by uploads. |
| Large companies | Move checks to a Postgres function or a background job writing `integrity_exceptions`. Add indexes per check. |
| AI drafting (flowcharts from walkthroughs) | A server route that drafts into a draft record. The approval guard keeps people in charge. |
| Regions | One Supabase project per hosting region, chosen per company at creation. |
