# Qynesis Property ERP

React, TypeScript, and Vite frontend for the first Qynesis demo. The screens and terminology draw on the supplied design package, with a responsive green theme and a dashboard-first demo entry point.

## Run locally

Requires Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

`npm run build` type-checks the application and emits `dist/`. Use `npm run preview` to try the build locally. A static host needs to serve `index.html` for application routes.

## Demo access

Open `/demo` or select the current profile in the sidebar. The picker lists all 18 roles from the design package plus App Owner, including the public guest entry. Each signed-in demo role also has an email shown in the picker and uses the shared password `QynesisDemo!`.

| Role | Demo email | Landing page |
| --- | --- | --- |
| Company Admin | `company-admin@demo.qynesis.test` | `/dashboard` |
| App Owner | `app-owner@demo.qynesis.test` | `/platform/owner` |
| Super Admin | `super-admin@demo.qynesis.test` | `/platform` |
| Property Owner | `owner@demo.qynesis.test` | `/portal/owner` |
| Tenant | `tenant@demo.qynesis.test` | `/portal/tenant` |
| Public Visitor | Guest | `/marketplace` |

App Owner can update their platform profile and toggle organization creation, marketplace listings, and scripted AI answers. Platform organizations, plans, and staff records are managed in their own screens. Property Owner uses a separate portal for the mock investment and payout statement.

## Codebase

- `src/app/` owns routing, route boundaries, and layout. The navigation manifest drives links, workspace search, and role-aware route guards.
- `src/features/` groups code and mock fixtures by product area. The dashboard, records, twin, AI, platform, portals, marketplace, and demo account screens are imported on demand.
- `src/shared/` holds reusable interface elements, styling, CSV export, and browser persistence.

## Demo scope

Company Admin modules offer section-specific record forms, workflow queues, approval actions, and local activity history. Finance includes balanced journal submission, vendor bill approvals, manual statement matching, invoice tax inputs, partial payments, and a post-dated cheque register. Dubai leases include Ejari reference and registration tracking. Enter a tax rate only when appropriate for the demo record.

The section assistant answers from saved records using local rules. The dashboard and digital twin supply their current view context. The dashboard metrics and operational records are seeded separately. Digital twins use a procedural preview and editable example floor plan. Marketplace viewing and deal flows are previews.

The messaging center saves drafts per demo account and opens WhatsApp or the device’s SMS composer. The outbox records the handoff when a user opens the composer. Sending and delivery status remain with the messaging app.

Team Chat is available at `/chat` for workspace demo roles. It supports a company-wide channel, joinable and invite-only rooms, and private one-to-one conversations. Vite dev and preview serve the same-origin HTTP API. The client polls for updates and the server stores conversations in `.qynesis-chat.local`. Set `QYNESIS_CHAT_STORE` to use a different file. The API uses the selected demo identity, so deploy it with real authentication and a production datastore before using live company data.

The assistant keeps per-account conversation history in the browser and can analyze the current record filters or recent messages in the active team conversation. Local analysis is available by default. To enable the connected model option, set `OPENAI_API_KEY` and `QYNESIS_OPENAI_MODEL` in the server process environment, then restart Vite. Select the connected model inside the assistant to send the current context and recent turns for that question. [OpenAI Responses quickstart](https://developers.openai.com/api/docs/quickstart)

The report builder filters live demo receivables aging, vendor payables, statement matching, and occupancy. Finance totals remain grouped by currency. Simulations project monthly net cash from property records using user-adjustable assumptions and provide visual comparisons, saved scenarios, and CSV export.

### Demo property artwork

The built-in ImageGen tool generated the architectural contact sheet stored in `public/portfolio-properties.webp`.

> Use case: photorealistic-natural. Create one landscape architectural contact sheet for the Qynesis demo portfolio. Three equal vertical panels laid out side by side with hard edges and no gaps or labels. Each panel is a separate realistic daylight exterior photograph of a fictional mid-rise property in Dhaka: left, an eight-floor contemporary green-glass business park with tree-lined approach; middle, a seven-floor terracotta and cream urban apartment building with planted balconies; right, a five-floor modern sandstone and glass shopping mall entrance. Make each facade centered within its own panel and fully recognizable when the individual panel is used in a small landscape property card, concentrating detail near the vertical center. Professional architectural portfolio photography, daylight, believable vegetation and materials. No text, logos, signage or watermarks.

The finance and operations workflows draw on US property ERP patterns for accounting, lease administration, and maintenance. Dubai references informed the cheque register and tenancy registration fields. [AppFolio accounting](https://www.appfolio.com/property-manager/accounting-reporting) · [Yardi Voyager Residential](https://www.yardi.com/product/voyager-residential/) · [Goyzer](https://www.goyzer.com/) · [PropSpace Manager](https://www.propspace.com/platform/propspace-manager)

The demo uses synthetic data and browser-local state. Production deployment requires backend authentication and authorization, organization and property scoping, a shared data layer, and implementation of the live AI, payments, identity, and media services described in the architecture package. Clearing this site's browser storage resets demo edits.
