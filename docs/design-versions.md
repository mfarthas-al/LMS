# App design versions

The signed-in app (dashboards, sidebar, buttons, cards) has had two looks. Both use the home page
palette: **sky** `#EAF4FB`, **ocean** `#0B4A6F`, **coral** `#FF6B5A`.

## Kept for later: "60/30/10" (tried 2026-12-10, switched back the same day)

Commit `6d2c9c0` (undone by a revert commit on 2026-12-10). To use it again, revert that revert
(`git log --grep "Revert \"Balance the app colours"` shows its id). Colours follow the 60 / 30 / 10 rule:

- **Sky (60%)**: page background, stat tiles, side panels (calendar, payment activity, checklist,
  admin "Manage" links), empty states, search and filter bars.
- **Ocean (30%)**: solid ocean sidebar (current page is a white pill with a coral dot) and ocean
  welcome banners on the dashboards.
- **Coral (10%)**: every main button ("Sign in", "Save", "New subject", "Continue learning"…) and
  small dots and highlights.
- White only where people read or type: forms, tables, lists, lesson text.

Screenshots: `docs/screenshots/dashboard-new-60-30-10.jpg`, `docs/screenshots/login-new-60-30-10.png`.

## In use: "white cards" (back in use from 2026-12-10)

Git tag **`design-v1-white-cards`** (commit `0845e06`).

- White floating sidebar, white welcome banners with an ocean art panel, white stat tiles.
- Main buttons are **ocean**; coral only on the dashboard banner buttons and "Create account".
- Lighter, airier, but mostly white rather than sky.

Screenshots: `docs/screenshots/dashboard-previous.jpg`, `docs/screenshots/login-previous.png`.

## How to switch back to "white cards"

The 60/30/10 look is one commit on top of "white cards", touching only 8 files
(`AppShell.tsx`, `button-class.ts`, `ui.tsx`, `HeroBanner.tsx`, `widgets.tsx` and the three
dashboard pages). To go back, undo that one commit:

```powershell
git revert 6d2c9c0
```

Then push to `main` to put it live. To come back to 60/30/10 later, revert that revert.

If those 8 files have changed a lot since, `git revert` may report conflicts; in that case compare
with the tagged version (`git diff design-v1-white-cards -- apps/web/src/components`) and copy the
old class names by hand. Or just ask Claude: "switch the app design back to the white cards
version (tag design-v1-white-cards)".
