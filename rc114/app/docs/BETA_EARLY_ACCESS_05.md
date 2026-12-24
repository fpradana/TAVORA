# Early Access 05 — Fooding-inspired Customer Experience

## Scope
Customer workspace only. Reference: Fooding – Smart POS Mobile App by Fanka for Korsa (user-provided Dribbble reference). The interpretation is original to TAVORA: neutral canvas, charcoal/coral accent, illustrated categories, product art, rounded catalogue cards and floating cart. No source assets from Fooding are redistributed. Four new AI-generated 3D-style food illustrations replace the four existing local WebP files. Two unillustrated menu entries retain category SVG placeholders. Artwork is synthetic and not representative of real restaurant food. No new database writes, endpoints, external service or dependency.

## Design system (customer scope)
- Canvas #f6f6f4, paper #ffffff, ink #232323, muted #686b6b, action #bd462f, subtle accent #fae9e2, border #e6e6e2.
- System sans-serif, compact section titles, prominent product prices; 22px card radius, 26px order panel, circular category navigation and action controls.
- Mobile two columns, larger layouts two/three columns based on available width; desktop order panel; narrow-screen floating cart with count and estimate.
- Item media and add button both open native dialog. Dialog is a bottom sheet on mobile and two-column panel on desktop. Keyboard Escape/close cancels without mutating cart. Price and options continue to use existing catalog and server rules.
- Keep missing media visually neutral, no invented discounts, ratings or availability.

## Run
Stop the prior server; extract into a new directory, then run `.\RUN_BETA_LOCAL.cmd` in PowerShell. Open http://127.0.0.1:4310/customer . Use a fresh beta database to see six demo entries; follow prior backup/restore documentation if retaining data. Do not reset an existing tester database. The same image keys are retained. Node 22.16 used for QA, Node 26 Windows remains unverified.

## QA and limitations
Critical regression and Chromium HTTP-bridge logs are included. Chromium uses actual local HTTP/SQLite via a bridge, with simulated browser storage/routing and local image bytes. The first render revealed clipping in the mobile detail image; the final layout was corrected and Chromium re-run. The screenshot directory includes desktop/mobile menu, product details, and floating cart. No direct-network Windows, Android/iOS, LAN/QR or printer tests; no full regression. Other workspaces and API/business logic unchanged. Local synthetic preview only; no real transactions.
