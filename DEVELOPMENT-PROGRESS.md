# KruGo & ROOMVERSE — development progress
Updated 15 December 2026. Branch: `development/roomverse-krugo`. Production `main` unchanged, baseline 5889e9dfacfdde75ca217d9282789a45266911cd. This branch inherits the twelve isolated stability commits from dev/krugo-stability-20261215; see DEV_PROGRESS_2026-12-15.md for their evidence.

## Current task / exact handoff
A2 founding backend and a flag-gated bilingual founding/treasury page are implemented. The full database job passed. The dedicated browser matrix caught emblem interaction defects; the native radio/card fix resolved them. The 24-combination ROOMVERSE Chromium test passed in run 49441884348 (all four widths, Russian/English, three palettes). The full database job on the same revision passed; the broader KruGo browser step was still running at the last inspection. A3 read-only public discovery is implemented and integration-tested. Next: confirm current browser checks, then implement transactional applications/approvals and invitations, with block/capacity/cooldown and account lifecycle checks. Keep incomplete actions hidden. Alternate with B1/B2/B3/B4. Do not enable the flag or merge.

## Track A
- [x] A0: read full beta/ROOMVERSE-ROADMAP.md; inspect actual main, development branch, CI, startup, auth, database and deployment.
- [x] A1: transactional, repeatable rv_ migration; independent kingdoms, members, room links, resources, ledger, creation request and audit tables; feature gate with explicit persistent account allowlist; pure defaults, XP and UTC helpers. Commit 44a0141; five targeted tests, full PostgreSQL integration passed (run 49440217951).
- [x] A2: permanent registration — backend implemented in 997695d; eight cumulative ROOMVERSE unit cases and enabled-pilot integration passed (run 49440720890). Concurrent same/different nonces, owner isolation, validated identity, host-only room association, atomic founding ledger and treasury, disabled/unauthorized HTTP requests, end/delete independence tested. UI implemented in 553e134; dedicated 24-combination test added in 2eb22ce; latest emblem interaction fix fcb0c3c passed the dedicated ROOMVERSE browser matrix. Physical device and deployment verification are still pending.
- [ ] A3: read-only discovery implemented in 8b4e73b (bounded search/cursor, public only, no member IDs/treasury, two-way block checks); full integration passed. Applications, invitations, governor decisions, capacity, cooldown, departure and succession pending.
- [ ] A4: editable identity, flags/emblems and descriptions (founding form with six vetted emblems implemented; editing pending).
- [ ] A5 dashboard (read-only persisted treasury and civilization progress view implemented; full game dashboard and visual territory pending).
- [ ] A6 transaction ledger history; founding rows present, mutation/settlement APIs pending.
- [ ] A7 daily actions; A8 professions; A9 offline production.
- [ ] A10 construction queue; A11 interactive settlement; A12 progression (helper present); A13 reputation.
- [ ] A14 proposals; A15 voting; A16 elections; A17 institutions.
- [ ] A18 map; A19 trade; A20 diplomacy; A21 alliances/federations.
- [ ] A22 global events; A23 research; A24 seasons; A25 customization; A26 balancing/security; A27 pilot.

## Track B
- [ ] B0: deployment integrity. Render backend krugo-beta-tzyr live SHA a19e5879d44af4d5b9e8e50d314323d2a9c78628 is behind main. Static sites getkrugo and krugo-social run af6459a06cf5f494747974206446dacaec2c26ad. All configured for main; no deploy triggered. Public health and service worker URLs were attempted but unavailable to the web tool; deployed assets/health remain unverified. Existing KruGo browser suite passed in run 49440771442 before the new ROOMVERSE UI and seat changes. Need latest full browser green, then approved tested SHA and rollback plan.
- [ ] B1: seat profile taps added only for visible eligible nonself members, stable seat rendering avoids redundant DOM replacement and preserves focus. Commit 1d05ebf; three targeted cases and integration passed. Prior compact seats and microphone changes preserved; two-device validation outstanding.
- [ ] B2: scroll retention on forced refresh, stable system-message anchors, explicitly scroll to latest after initial load or send. Commit eca2297; five targeted scroll cases plus six previous refresh cases passed; integration passed. Full existing KruGo browser suite passed before the new UI (run 49440771442); latest complete verification pending.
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
- Initial founding from current live room requires verified host and membership, optional link independent from kingdom. No post-founding link management, membership mutation, role transfer, economy mutation or destructive operations yet. Public discovery is read-only and currently not presented as a joinable frontend feature.
- A2 dedicated enabled-browser matrix passed; account lifecycle/privacy, real devices, two-device realtime and release gate remain pending. The broad existing suite passed 320/393/768/1280 RU/EN before the ROOMVERSE UI was integrated. Earlier test fixture changes preserve behavioral assertions; no tests skipped to claim success.
- No payment, new infrastructure, credential edits, production merges or deployments. All work is isolated. GitHub Actions uses existing disposable PostgreSQL and synthetic fixtures. Code Mode targeted harnesses are not substitutes for full CI.

## Subsequent implementation log
| Commit | Files / changes | Evidence |
|---|---|---|
| 553e134 | beta/public/roomverse-ui.js, roomverse.css, app.js, index.html, sw.js, package.json, tests/roomverse-ui.test.cjs | Dedicated page via profile and host room settings; actual treasury and progress only, Russian/English, optional room link, stable retry nonce, no unfinished actions; 2 unit cases passed. Cache 455. |
| 2eb22ce | roomverse-ui.js, tests/roomverse-layout.cjs, workflow, index, sw | Enabled browser test matrix 4 widths × 2 languages × 3 palettes, disabled entry, retries, draft retention and actual resource display; minor UI safety fixes. Cache 456. CI integration passed; browser exposed pointer interception. |
| 1d05ebf | live-audio-ui.js, style.css, tests/voice-seats.test.cjs, package, index, sw | Compact avatar profile buttons for known nonblocked remote members; stable focus/markup; 3 targeted cases and full integration passed. Cache 457. |
| 9261cba | roomverse.css, index, sw | Fixed emblem artwork hit testing and scroll margin; cache 458. Browser 320px RU orange/cream/premium passed; EN still failed selecting a transparent overlay. |
| 8b4e73b | roomverse.js, tests/roomverse.test.cjs, tests/integration.test.cjs | Read-only discovery query with bounded keyset pagination, literal search, public data only, active governor and block filtering; 2 new unit cases and full integration passed (49441806102). No new schema or mutation. |
| fcb0c3c | roomverse.css, tests/roomverse-layout.cjs, index, sw | Native visible radio and accessible card tap with assertion, not a forced click. Cache 459. Dedicated 24-combination ROOMVERSE Chromium step and full integration job passed (49441884348); broad KruGo layout step still running at last inspection. |

### Additional independent decisions
- ROOMVERSE entry is in Profile and existing host room settings (not an extra composer or live stage button). Founding from a room requires explicit opt-in checkbox; return preserves the existing per-room draft. No frontend or backend release enabled. The initial treasury and level are real API data; no fictional map or unimplemented gathering button is presented as working.
- Public kingdom discovery currently hides any kingdom with a block relationship between the requesting account and its founder, governor or active citizen. This conservative policy prevents blocked-profile exposure until membership/privacy governance is finished.
- No production test accounts, production data changes or deployment actions. The branch is a development candidate, not an approved release. Latest checks: https://github.com/sherafgan0012/krugo/actions/runs/49441884348

## Handoff checkpoint
- Tested code head: `fcb0c3c1adc9cfd1673540d879ed879aaf54cd9f`. Subsequent changes only update this report. `main` was rechecked and remains `5889e9dfacfdde75ca217d9282789a45266911cd`.
- 20 new targeted unit/regression cases this master session (10 ROOMVERSE domain, 2 UI helpers, 5 chat scroll, 3 seat-profile), plus the earlier 35 stability cases; full Node check and actual disposable PostgreSQL integration passed at the code head. ROOMVERSE dedicated browser matrix passed 24 configurations, including opt-in gating, retry nonce, real-shaped treasury, escaped text and return-to-room draft. The broader KruGo suite previously passed before ROOMVERSE UI; current run must be checked before release.
- Next precise task: inspect the final broad layout step at https://github.com/sherafgan0012/krugo/actions/runs/49441884348 . Fix any regression. Then add A3 application/approval transaction tests first (same-account lock order, active governor authorization, 50-citizen cap, one-citizenship constraint, 24-hour cooldown, blocked relationships, deduplicated writes). Add applications/approval backend; invitation and succession next. Only then connect real citizenship controls. Continue B3/B4 actual two-device synchronization work in parallel. Do not merge or deploy.
