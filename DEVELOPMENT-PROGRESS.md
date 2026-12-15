# KruGo & ROOMVERSE — development progress
Updated 15 December 2026. Branch: `development/roomverse-krugo`. Production `main` unchanged, baseline 5889e9dfacfdde75ca217d9282789a45266911cd. This branch inherits the twelve isolated stability commits from dev/krugo-stability-20261215; see DEV_PROGRESS_2026-12-15.md for their evidence.

## Current task / exact handoff
A2 founder registration backend and schema are implemented and integration-tested. Next: connect the disabled-by-default ROOMVERSE UI (separate page, bilingual, return-to-room draft preserved) and add a focused browser suite. Then A3 citizenship/discovery, alternating with B1/B2/B3/B4. Do not enable the flag or merge.

## Track A
- [x] A0: read full beta/ROOMVERSE-ROADMAP.md; inspect actual main, development branch, CI, startup, auth, database and deployment.
- [x] A1: transactional, repeatable rv_ migration; independent kingdoms, members, room links, resources, ledger, creation request and audit tables; feature gate with explicit persistent account allowlist; pure defaults, XP and UTC helpers. Commit 44a0141; five targeted tests, full PostgreSQL integration passed (run 49440217951).
- [ ] A2: permanent registration — backend implemented in 997695d; eight cumulative ROOMVERSE unit cases and enabled-pilot integration passed (run 49440720890). Concurrent same/different nonces, owner isolation, validated identity, host-only room association, atomic founding ledger and treasury, disabled/unauthorized HTTP requests, end/delete independence tested. UI pending.
- [ ] A3: citizenship, applications and invitations; public discovery, privacy, blocks, capacity, cooldown, departure and governor succession; separate game roles.
- [ ] A4: editable identity, flags/emblems and descriptions (founding presets implemented, editing pending).
- [ ] A5 dashboard (read-only own snapshot API implemented; visual territory pending).
- [ ] A6 transaction ledger history; founding rows present, mutation/settlement APIs pending.
- [ ] A7 daily actions; A8 professions; A9 offline production.
- [ ] A10 construction queue; A11 interactive settlement; A12 progression (helper present); A13 reputation.
- [ ] A14 proposals; A15 voting; A16 elections; A17 institutions.
- [ ] A18 map; A19 trade; A20 diplomacy; A21 alliances/federations.
- [ ] A22 global events; A23 research; A24 seasons; A25 customization; A26 balancing/security; A27 pilot.

## Track B
- [ ] B0: deployment integrity. Render backend krugo-beta-tzyr live SHA a19e5879d44af4d5b9e8e50d314323d2a9c78628 is behind main. Static sites getkrugo and krugo-social run af6459a06cf5f494747974206446dacaec2c26ad. All configured for main; no deploy triggered. Health/assets not independently checked. Need full browser green, then approved tested SHA and rollback plan.
- [ ] B1: live room/voice hierarchy (prior compact seats and microphone changes preserved; two-device validation outstanding).
- [ ] B2: scroll retention on forced refresh, stable system-message anchors, explicitly scroll to latest after initial load or send. Commit eca2297; five targeted scroll cases plus six previous refresh cases passed; integration passed. UI verification ongoing.
- [ ] B3: inbox, private conversations, notification and transport latency; prior stale-response and foreground/reconnect guards retained.
- [ ] B4: chess (prior conflict/reconnection changes retained; two-device clock, move latency and visual checks pending).
- [ ] B5 discovery; B6 room creation; B7 profiles; B8 mobile installation; B9 performance/accessibility; B10 privacy/security; B11 onboarding; B12 beta feedback.

## Tests and commits, this session
| Commit | Files / changes | Evidence |
|---|---|---|
| 44a0141 | beta/roomverse.js, server.js, package.json, tests/roomverse.test.cjs, tests/integration.test.cjs | JS syntax + 5 targeted tests + CI integration success; schema repeat, partial unique citizenship, balance constraints, ledger dedupe, room hard-delete independence |
| bdc1227 | beta/tests/layout.cjs | Correct obsolete private send-button selector to canonical .kc-send; not an app behavior change |
| eca2297 | beta/public/app.js, index.html, sw.js, package.json, tests/chat-refresh.test.cjs, tests/chat-scroll.test.cjs | Syntax, 5 new scroll tests + 6 previous refresh tests passed; cache 454; CI integration success; browser 320 RU/EN passed, later width failed at stale preview heading selector |
| 997695d | beta/roomverse.js, tests/roomverse.test.cjs, tests/integration.test.cjs | Syntax, 8 cumulative domain/guard cases, full integration success including second local test server with real authentication and synthetic allowlisted users |
| 01fffb0 | beta/tests/layout.cjs | Preview title assertion selects actual h2 rather than h3 description heading; CI pending |

Latest verified A2 integration: https://github.com/sherafgan0012/krugo/actions/runs/49440720890
Previous chat/browser run: https://github.com/sherafgan0012/krugo/actions/runs/49440481224
Latest branch checks: https://github.com/sherafgan0012/krugo/actions?query=branch%3Adevelopment%2Froomverse-krugo

## Decisions and risks
- Additive migration uses advisory transaction lock; no production DB access. Existing account deletion is soft; RV membership/succession handling on deletion/suspension and export must be addressed before pilot. No production data was created.
- Pilot flag ROOMVERSE_ENABLED must be exactly true and ROOMVERSE_PILOT_USER_IDS must explicitly include a persistent account. Empty allowlist denies everyone; no wildcard. This is a conservative account-level cohort gate, not a fully implemented community allowlist. Do not set these variables on Render.
- Founder serializes writes on the existing user row, uses generated IDs and a UUID nonce plus normalized request hash; same nonce returns same kingdom, changed body conflicts. Starting treasury is server-generated: gold/food/wood 200, stone 150. Future actions must use the same locking and ledger discipline. Resource cap is 5000. No user-supplied prices/balances.
- Initial founding from current live room requires verified host and membership, optional link independent from kingdom. No post-founding link management, membership mutation, public discovery, role transfer, economy mutation or destructive operations yet.
- A2 form/UI, enabled-browser testing, account lifecycle/privacy, 393/768/desktop full suite, real devices, two-device realtime and release gate pending. Earlier test fixture changes preserve behavioral assertions; no tests skipped to claim success.
- No payment, new infrastructure, credential edits, production merges or deployments. All work is isolated. GitHub Actions uses existing disposable PostgreSQL and synthetic fixtures. Code Mode targeted harnesses are not substitutes for full CI.

## Continuous audit pass 2 — 15 December 2026
Branch dev/continuous-audit-pass2-20261215 based on 8b4e73b, which already includes A2 founder UI and A3 discovery API; old progress above is historical. New work: reapplied UTC validation; cleared room-consent carryover and pilot-denied state; changed emblem overlay to native visible radio; added read-only public discovery UI with search, pagination, error/retry and preserved draft; hardened event/club/navigation refresh against obsolete account and request state. Service worker assets version 460; app.js 459. A2 visual gate unresolved; A3 discovery UI implemented but citizenship mutations remain pending. Initial baseline CI integration succeeded and layout failed on mountain radio; new CI queued/in progress. 20 distinct supplemental test callbacks passed across the latest reviewed domain, UI and session suites (not native CI). Local checkout blocked by DNS. See four companion audit files for exact evidence and continuation. No production changes.

## CI follow-up, candidate e44cb6f
GitHub Actions run 49442320281 integration job completed successfully: native npm run check and npm run test:integration on disposable PostgreSQL both passed; integration suite 19/19. Layout job in_progress. See https://github.com/sherafgan0012/krugo/actions/runs/49442320281. Full production release remains blocked on unresolved milestones and real-device validation.
