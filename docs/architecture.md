# Engineering guide

Start at [App.tsx](../src/app/App.tsx) for a URL and [screens.ts](../src/app/screens.ts) for the component that renders it. Some older screens still live together in `features/design/screens`. Follow the registry before editing a similarly named file.

## Where changes belong

| Area | Entry points and responsibility |
| --- | --- |
| Routing | `src/app` owns navigation metadata, lazy imports, loading and error states, and the workspace shell. |
| Workspace | `src/features/session` owns demo accounts and access checks. `design/Providers.tsx`, `kit` and `store` supply the shared workspace UI and state. |
| Billing | `src/features/billing/Invoices.tsx` is the route. `Billing.tsx` coordinates the editor, documents, receipts and delivery. `ledger.ts` owns billing rules and `repository.ts` owns IndexedDB. The portal uses `ClientInvoices.tsx` directly. |
| Leasing | `src/features/leasing/Leases.tsx` shows contracts. `LeaseFlow.tsx` handles data entry. Keep schedule and overlap rules in `leaseTerms.ts`. |
| Operator actions | `src/features/design/flows.tsx` connects workspace actions to dialogs, including leasing and `maintenance/WorkOrderFlow.tsx`. |
| Public services | `src/features/marketplace/requests` separates the inbox, request details, access, board state and API calls. `src/features/investments` owns investor workflows. |
| Shared code | `src/shared/lib` holds utilities such as downloads and portal transport. `src/shared/ui` holds reusable controls. Keep business rules with the feature that owns them. |
| Server | `server` contains the investment and request handlers, chat and invoice review. `vite.config.ts` wires plugins into the local app. |

## Add a workspace page

1. Put the page under `src/features/<feature>/`. Keep data access separate from rendering. A default export can receive the current `screen`.
2. Add a unique key and path in [navigation.ts](../src/app/navigation.ts). Set the group, area and visibility. Review the group in the menu and the role rules in [accounts.ts](../src/features/session/accounts.ts).
3. Map that key in [screens.ts](../src/app/screens.ts) using `lazy(() => import('../features/example/Example'))` or the existing `pick` helper for a named export. TypeScript checks every screen key and named export. Import helpers directly from small modules so they do not pull pages into startup.
4. [WorkspaceRoutes.tsx](../src/app/WorkspaceRoutes.tsx) applies access checks and the shell. Public pages and home render outside the shell. Only add a top-level route in App when it needs an independent provider tree, as with `/invest` and `/requests`.
5. Test a direct URL, in-app navigation, restricted roles, a narrow viewport and reload. In the browser Network panel, check which JavaScript files load before and after opening a dialog.

## Connect an integration

Follow [requests/api.ts](../src/features/marketplace/requests/api.ts) for a feature adapter. The marketplace and investor portal share the tab session `invest.session` through [portalApi.ts](../src/shared/lib/portalApi.ts). Service requests use `service: true` on POST `/api/investments`. ERP demo role selection is separate.

Keep credentials and authorization checks on the server. Bind resources to the authenticated account and test denied access across accounts. Add server tests for invalid input and upstream failures. A static deployment of `dist/` needs SPA fallback for client routes and a separately hosted API for server operations. Vite plugins do not ship inside the browser bundle.

## Preserve existing records

- When changing the workspace shape, review `readLocal` in the design store and migrate saved `qynesis:design:v2` data before checking required keys. Test an older snapshot to catch a reset to demo defaults.
- Billing uses the `bills` object store in `qynesis-billing`. For schema changes, increment the database version and handle upgrades from existing databases. Seed only new stores. Preserve invoice number uniqueness and version checks.
- Browser storage is local to the demo. Multi-user persistence requires a server repository and authorization for each operation.

## Verify a change

Use Node 22.12 or newer and run `npm ci` on a fresh checkout. Run `npm run dev` for development, `npm test` for Node tests, and `npm run check` for tests, TypeScript and the production build. Use `npm run preview` to exercise the built routes.

[Domain tests](../tests/domain.test.mjs) load TypeScript through Vite. Add examples alongside those tests for business rules and registration changes. Put server behavior tests in `server/*.test.mjs`. Browser checks are separate from the automated suite.

## ERP service selection

Open `/signup` to create a browser-local demo organization. The service, country and time zone live in `features/session/workspaces.ts`. Extend the country list together with billing markets. The legacy demo roles continue to use the original data. New workspaces use their profile ID for the design store, hotel inventory and billing database.

Hotel managers enter at `/hotel`. The hospitality screen group includes the front desk, rooms and bookings. Shared maintenance and invoicing use the same route keys for both services. Apply service restrictions in `allows` so menus and direct links agree. Test new routes in both workspaces.

`features/hotel/stays.ts` handles inventory rules. A booking holds nights up to the departure date. Check-in requires a ready room and checkout sends it to cleaning. The shared invoice register receives drafts for completed stays. These staff-entered reservations are independent of public marketplace requests.

This demo stores profiles and reservations on the local browser. Production use needs authenticated membership, server-side access checks and atomic inventory updates across devices.

## Hotel calendar and practice shifts

`features/hotel/Planner.tsx` shows seven nights from the hotel's local date. Checkout frees the departure night for a new booking. Check-in still requires the prior guest to depart and the room to be ready. Reservation edits pass through `amend` in `stays.ts` to recheck dates and capacity before saving.

Open `/hotel/simulation` as a hotel manager. `shift.ts` constructs independent sample snapshots using the same reservation, checkout and housekeeping functions. The player selects a snapshot and never persists it. The three scenarios illustrate a regular day, a weekend rush and a cleaning delay. Revenue figures estimate one night from checked-in guests. Available inventory excludes blocked rooms.

## Room operations

The Rooms page uses `roomBoard.ts` to calculate one primary status per room. In-house guests take priority, followed by cleaning and maintenance blocks, arrivals covering tonight, then availability. A future booking appears as a next arrival. The front desk counts arrival events independently, including rooms awaiting checkout or cleaning.

Hotel signup sets an internal service profile. Existing workspaces default to Standard. Change the profile in Rooms to customize the inspection checklist. Star labels are internal presets and do not certify a rating. Room edits preserve contracted rates on existing stays and cannot reduce capacity below guest counts. Exported CSV files omit guest identity and phone numbers.
