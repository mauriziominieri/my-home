# AI Agent Instructions — my-home

1. **Read `AI_HANDOFF.md` first** before inspecting or modifying code in this repository. It contains the full architecture, Firestore schema/rules invariants, Vite 8 / PWA / Render constraints, and file map.
2. **Always keep `AI_HANDOFF.md` updated:** Whenever you add, remove, or significantly change features, user flows, components, utilities, `server.ts` routes, Firestore collections/rules, environment variables, or build/PWA behavior, **you MUST update `AI_HANDOFF.md`** (date + affected sections) before finishing so the next AI assistant always has an accurate, up-to-date handoff.
3. Follow the project rules in `AI_HANDOFF.md`: Italian UI, no `window.alert`/`window.confirm`/`window.open`, preserve real data and Test Mode (`firestoreWritesDisabled`), validate rules with `npx eslint firestore.rules`, and verify builds with `npm run lint` and `npm run build`.
