# Design references

| File | Source | Used in |
|---|---|---|
| `finance-bento-reference.tsx` | Finance Bento, @romanvasnev (MIT) | `client/src/components/ui/finance-bento.tsx` |
| `sidebar-nav-reference.tsx` | Dashboard Sidebar, @arunjdass (licence not stated) | `client/src/components/ui/dashboard-sidebar.tsx`, `client/src/layouts/` |

These are the originals, kept for comparison; the app does not import them.

Changes in the app:

- Sample finance and workspace data replaced with OpsHandoff records; the currency switch is removed.
- Sidebar items are router links and buttons instead of clickable `div`s.
- Dashboard breakpoints follow the panel width, because the sidebar takes part of the window.
- Every record value placed in the dashboard's HTML is escaped.
