# Backlog

/factory next takes the first unchecked item, checks it, and runs it.
Keep one feature per line as `- [ ]`, small enough for one pass through the loop.

- [x] Undo deleting a logged workout (confirm, then restore from a small undo stack)
- [x] Show best-lift PR badges on the History list
- [x] Configurable rest timer between sets (default off) — already shipped in `main`: Settings → Rest timer (Off, 60–180 s), per-exercise rest seconds, pause/resume, lock-screen support. The fresh-install default stays 90 s (not flipped; that would contradict the shipped design and the existing profile)
- [x] Export session history as CSV from the History screen
- [x] When importing a week and deciding whether an exercise is correct or not, as of today I only have the option to swap to a different exercise, I have no agency in correcting the sets, reps and weight of the exercises. Therefore, this should be added. → 007-edit-imported-set-details
- [x] When importing a week and when creating one, for each exercise/complex the sets are considered to have the same weight, whereas in reality what happens is that my coach often gives me progressive sets (maybe 4, 2 at a weight and the other 2 heavier). Add the option to individually adjust the sets' weight. → 008-progressive-set-weights
- [x] Add a "What's changed/What's new" dialog when first opening the app after an update. It should list all the major changes. → 009-whats-new-dialog
- [x] Set up an automatic build of the APK after each feature so that i can have it directly test in in my phone, I guess it might be useful to divide dev and prod environments and push to prod only after finishing testing and after some features. Tell me how you would tackle this. → 010-auto-apk-build
- [x] In the dev/test Android app (olygym.app.test), tell me when a newer dev build is available: check the rolling GitHub "dev" prerelease and offer a one-tap download/install, and hide the prod Update row in the test app → 012-dev-build-update-check
- [x] Pin the GitHub Actions in .github/workflows/android-dev.yml to full commit SHAs (with Dependabot keeping them current) instead of mutable major tags → 013-pin-actions-sha

## M3 Expressive follow-ups (DESIGN.md §15.10)

- [x] M3 Expressive follow-up 1: Shape foundations — retire the raw 20px; move `.sect-b`/`.card`, `.tile`, `.wday`, the wide `#tabbar` and `.coach-cta` onto `--m3-shape-l`, tab indicator to 11px, in `frontend/src/m3.components.css` → 015-shape-foundations
- [x] M3 Expressive follow-up 2: Type foundations — add the display-small roles to `frontend/src/m3.tokens.css`; move `.hero-t`, `.card .big` and the one-off sizes onto roles in `frontend/src/m3.components.css` (DESIGN.md §15.4) → 016-m3-type-foundations
- [x] M3 Expressive follow-up 3: Progress indicator — make the wave the one progress treatment and replace the inline bar in `DownloadProgress` (`frontend/src/views/Settings.jsx`) (DESIGN.md §15.6) → 017-m3-progress-indicator
- [x] M3 Expressive follow-up 4: Button group — add the connected group primitive to `frontend/src/components/ui.jsx` and `frontend/src/m3.components.css`, used first by Stats and Workout (DESIGN.md §15.6) → 020-button-group
- [x] M3 Expressive follow-up 5: Expressive list item — add the row primitive to `frontend/src/components/ui.jsx` and `frontend/src/m3.components.css`, replacing `.item` where the loop screens use it (DESIGN.md §15.6) → 024-expressive-list-item
- [ ] M3 Expressive follow-up 6: Stat tile — add the tile primitive to `frontend/src/components/ui.jsx` and `frontend/src/m3.components.css` (DESIGN.md §15.6)
- [ ] M3 Expressive follow-up 7: Home — apply the §15.7 direction to `frontend/src/views/Home.jsx`
- [ ] M3 Expressive follow-up 8: Plan — apply the §15.7 direction to `frontend/src/views/Plan.jsx`
- [ ] M3 Expressive follow-up 9: Workout — apply the §15.7 direction to `frontend/src/views/Workout.jsx`, including the current-load figure and the button group
- [ ] M3 Expressive follow-up 10: Stats — apply the §15.7 direction to `frontend/src/views/Stats.jsx`, including the `Weight 30d` role
- [ ] M3 Expressive follow-up 11: History — apply the §15.7 direction to `frontend/src/views/History.jsx`, including the `headline-s` month headings
- [ ] M3 Expressive follow-up 12: Library — apply the §15.7 direction to `frontend/src/views/Library.jsx`
- [ ] M3 Expressive follow-up 13: Muscles — apply the §15.7 direction to `frontend/src/views/Muscles.jsx`, type and legend only
- [ ] M3 Expressive follow-up 14: Competitions — apply the §15.7 direction to `frontend/src/views/Competitions.jsx`
- [ ] M3 Expressive follow-up 15: Settings — apply the §15.7 direction to `frontend/src/views/Settings.jsx`, calm rows and neutral rails
- [ ] M3 Expressive follow-up 16: WeekEdit and the sheets — apply the §15.7 shape direction to `frontend/src/views/WeekEdit.jsx` and `frontend/src/sheets.jsx`, with sheet and dialog behaviour untouched