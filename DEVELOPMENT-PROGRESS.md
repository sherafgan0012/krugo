# KruGo & ROOMVERSE — development progress
Updated 15 December 2026. Branch: `development/roomverse-krugo`. Production `main` unchanged, baseline 5889e9dfacfdde75ca217d9282789a45266911cd. This branch inherits the twelve isolated stability commits from dev/krugo-stability-20261215; see DEV_PROGRESS_2026-12-15.md for their evidence.

## Current task / exact handoff
See the resumed development section at the end for the latest verified state, concurrent branch warning and exact next action.

A2 founding backend and a flag-gated bilingual founding/treasury page are implemented. The full database job passed. The dedicated browser matrix caught emblem interaction defects; the native radio/card fix resolved them. The 24-combination ROOMVERSE Chromium test passed in run 49441884348 (all four widths, Russian/English, three palettes). The full database job on the same revision passed; the broader KruGo browser step was still running at the last inspection. A3 read-only public discovery is implemented and integration-tested. Next: confirm current browser checks, then implement transactional applications/approvals and invitations, with block/capacity/cooldown and account lifecycle checks. Keep incomplete actions hidden. Alternate with B1/B2/B3/B4. Do not enable the flag or merge.

## Track A
- [x] A0: read full beta/ROOMVERSE-ROADMAP.md; inspect actual main, development branch, CI, startup, auth, database and deployment.
- [x] A1: transactional, repeatable rv_ migration; independent kingdoms, members, room links, resources, ledger, creation request and audit tables; feature gate with explicit persistent account allowlist; pure defaults, XP and UTC helpers. Commit 44a0141; five targeted tests, full PostgreSQL integration passed (run 49440217951).
- [x] A2: permanent registration — backend implemented in 997695d; eight cumulative ROOMVERSE unit cases and enabled-pilot integration passed (run 49440720890). Concurrent same/different nonces, owner isolation, validated identity, host-only room association, atomic founding ledger and treasury, disabled/unauthorized HTTP requests, end/delete independence tested. UI implemented in 553e134; dedicated 24-combination test added in 2eb22ce; latest emblem interaction fix fcb0c3c passed the dedicated ROOMVERSE browser matrix. Physical device and deployment verification are still pending.
- [x] A3: discovery, applications, approval, withdrawal, invitations, departure and interim succession implemented and integration-tested; dedicated browser matrix passed. Physical device and final release checks remain pending. See resumed development section.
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
- [ ] B3: authenticated real-time invalidation transport implemented for group and private messages with polling fallback; real PostgreSQL integration passed. Two-browser test isolated; physical devices, notification coverage and multi-instance delivery remain pending.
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

## Resumed development — 15 December 2026

This section supersedes the earlier handoff. Previous complete run 49441884348 was green for both integration and layout. The resume session added ten commits to development/roomverse-krugo through `805c06529f5c90f2cc4f95547beccb0bde52c377`, followed by one isolated browser-test commit `aa6f949`.

### Track A — A3 citizenship and invitations
- Public discovery, application submission and withdrawal, governor review/approval/decline: implemented in 4cb8dab, dbbcf22, 03435fa. PostgreSQL tests verify authorization, blocks, duplicate requests, one citizenship, cooldown and a concurrent race for the 50th citizen slot. The 24-configuration Chromium matrix passed.
- Departure and succession: 17d6065, 15b188d, 620b0d8. Explicit confirmation and UUID nonce, replay safety, 24-hour cooldown, oldest eligible interim successor, preservation of shared history and treasury. If no eligible successor exists the kingdom remains dormant, not deleted. Account deletion retires citizenship in its existing transaction even with the flag disabled. Export includes own memberships, applications and founded kingdom metadata. Other pending applications close when citizenship changes. Full integration and the 24-case browser matrix passed; entire run 49444259756 green.
- Private invitations: cac5294, 805c065. Only eligible, existing accepted connections can receive invitations; explicit recipient consent, block checks at listing and acceptance, governor authority, capacity, replay-safe accept/decline/revoke, outgoing invitations revoked on governor departure, own invitation export, no private kingdom disclosure to uninvited accounts. Real PostgreSQL integration passed (49444438474 and 49444569096). Latest 24-combination browser matrix passed (49444569096, dedicated step). Acceptance tested in DB; browser covers incoming decline and governor send/revoke. No gameplay mutations beyond citizenship.
- Additive DB changes: rv_applications, rv_departure_requests, rv_invitations, partial unique governor index. Existing shared assets retained. No production DB access. Suspension remains reversible and does not transfer a governor automatically; suspended governors cannot act and affected kingdom discovery/acceptance is frozen. A moderation/lifecycle policy review and recovery path for dormant kingdoms remain release gates.

### Track B — B3 real-time chat
- d043d78: authenticated same-origin SSE invalidations for live/group and direct messages, no contents or IDs in signals; session/authorization and block checks before emission, connection limits and cleanup, 200 ms server coalescing, 250 ms client refresh debounce, existing polling fallback, message-only group refresh. Cache 460; later UI cache through 463. New module beta/chat-streams.js.
- a1fd61c: fix synthetic message label interfering with old search assertion; actual PostgreSQL group and private stream integration confirmed and full check passed (49443738218). Existing tests are not bypassed. In-process delivery only: multiple server instances and edits/reactions still rely on polling; physical device and deployed latency are not measured.
- aa6f949: focused browser test with two independent Chromium contexts and real HTTP EventSource, disables periodic polling only inside synthetic test to establish causal delivery; checks group/direct send and cleanup. This test is preserved on dev/krugo-chat-stream-test-20261215 because another writer advanced the shared branch before the compare-and-set ref update. Its test run 49444816012 was pending at handoff. Do not claim physical-device or production verification.

### Commit and test evidence
| Commit | Scope | Test evidence |
|---|---|---|
| 4cb8dab | roomverse.js, tests | 2 new domain cases; full CI run 49443119720 green |
| d043d78 | chat-streams.js, server, app, cache, tests | 3 stream unit cases; initial integration failed an unrelated search fixture because synthetic message included “private” |
| a1fd61c | integration fixture and group stream | full integration passed 49443738218 |
| dbbcf22 / 03435fa | membership UI, CSS, cache, browser tests | 24-case browser step + integration passed 49443894108 |
| 17d6065 / 15b188d | departure, privacy/export, nonce, queue minimization | full integration passed 49444077239 and 49444164086 |
| 620b0d8 | confirmed leave UI, cache and retry tests | complete CI green 49444259756 |
| cac5294 / 805c065 | private invites API/UI, privacy export, cache and tests | integration and 24-case ROOMVERSE browser step passed 49444569096; broad layout still running at last check |
| aa6f949 | tests/chat-stream-layout.cjs and workflow | isolated branch; pending run 49444816012 |

### Concurrent repository work and exact next action
An independent writer advanced the shared development branch (observed head 608f4a424055820ada7f6e88c776de35d4380eb7, containing 805c065) and main (observed e9283493d5b1f3d0bb1cba764892afee70d38191, message “Optimize chess avatar audio hit targets, sound recovery and state rendering”). This session made no main writes, merges, deployments, credential edits or payments; deployment status of independently changed main is unverified. Do not force-push or overwrite another session. Reconcile the current shared branch with the isolated test after its CI completes. Review any independent commits and verify main/Render release SHA anew. Then A4 editable identity, A5 actual territory/dashboard, A6 ledger and A7 daily actions with server-authoritative UTC accounting; alternate with B4 chess reconnection and physical-device validation. Flag remains off; do not merge or deploy without approval.

## Micro-level audit — three-track checkpoint (15 December 2026)
Existing development branch retained. Concurrent citizenship/invitation commits were detected and preserved by re-reading files before writes. Inherited departure CI 49444259756: integration and layout passed. New chat nested menu race guards, reply integrity, citizenship UI consent/revocation handling, and responsive settlement landscape preview committed (7e04dee, 77ea777, 31c077d, 608f4a4). 4/4 chat and 6/6 ROOMVERSE UI supplemental callbacks passed; current native CI 49444752653: integration completed success; layout in_progress. New COMPONENT-AUDIT.md records micro-component statuses and limitations across tracks A/B/C. Landscape is illustrative and not persisted territory; no construction or economy functionality claimed. Screenshot inspection, actual multiplayer/device tests and complete component inventory still pending. No production changes. Read NEXT-TASKS.md before resuming; reconcile earlier audit branch safeguards without overwriting newer work.

## Follow-up — persistent local territory and first daily economy
Active branch development/roomverse-krugo. Reconciled prior session refresh safeguards (f640070); preserved chat-stream handling. Added nine persistent local plots and member-only ledger (2662bfd), UI and pagination (31c12f9), matching assets (fd28ea1). Both jobs in run 49516759320 passed. Added transactional daily gathering (84db2a3), gathering interface with explicit selection/confirmation/receipt (b75e78c), concurrency tests (5798024), responsive retry tests (6e4e478), asset version 466 (fd625f0). Native run 49517254269 integration passed; layout pending when checked. Privacy export, retry-key guard and export tests (c516e75/a0b88df/f89ea33) awaiting exact-candidate verification. 4 session, 18 domain and 7 UI supplemental callbacks passed. No deployment, credentials, production DB, payment, or flag changes. Local territory not world ownership; construction, profession selector/cooldown, passive production and full multiplayer/visual review outstanding. See NEXT-TASKS.md and COMPONENT-AUDIT.md.

Latest code candidate f89ea33 (run 49517436514): native integration job passed, including npm run check and PostgreSQL integration with account export scoping tests. Layout job still in progress at last inspection. https://github.com/sherafgan0012/krugo/actions/runs/49517436514

## Profession and chat submenu phase
Previous candidate 49517436514 fully green. Implemented profession backend c0023b4, selection UI 41a2661, RU/EN cards, retry and cooldown tests; carried account profession into new membership records 5dd90a2 and verified cross-kingdom cooldown via d90ce21. Native integration passed in 49519083336; layout pending. Fixed chat invitation submenu session/nav/close races a245a43, tests 40f12ae, cache 468 ae2928e. Supplemental 20 domain, 8 UI, 8 composer callbacks passed. Latest exact combined candidate CI must be checked. Next building queue and passive production; no deployment or production changes.

## Construction phase
Previous profession/chat candidate 49519177975 fully green. Added five-building server catalog, persisted construction and one-queue constraints, transactional start and member-triggered completion (1bada08), plot occupancy and bilingual catalog UI (215c932), responsive fixtures and native concurrency tests (39f5a00), server-derived progress (57c0f58), account export and revision (bad5b05/914361b), and queue refresh on entry (1872df9). 22/22 domain and 9/9 UI supplemental callbacks passed. Native integration runs 49519895490 and 49519962000 passed; exact latest candidate 77a54d5 run 49520179812 queued at handoff. No production changes. Passive production, automatic/ticking countdown, upgrades, trade, governance, world map and manual visual/multiplayer testing still outstanding. All six reports updated; read NEXT-TASKS.md before resuming.
