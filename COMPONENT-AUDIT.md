# COMPONENT-AUDIT — KruGo & ROOMVERSE
Updated 15 December 2026. Working branch: development/roomverse-krugo. This is a hierarchical, growing inventory, not a claim that every control has already been inspected. Evidence must be tied to the exact candidate SHA. Status vocabulary: Not inspected / Inspected / Needs improvement / In development / Implemented / Testing required / Verified / Blocked. “Verified” applies only to the named test scope, not full production readiness.
## Track B/C — chat product (first priority)
| Component / location | Status | Functional/visual findings | Improvement implemented or next action | Test evidence / limitations / final review |
|---|---|---|---|---|
| B.CH.01 Live room header: back, avatar/name, member count, search, settings | Inspected | Source shows dedicated header; touch, truncation and visual hierarchy not yet individually reviewed | Test each host/participant menu, long RU/EN names, audio status | Full previous layout job passed; current screenshot review pending |
| B.CH.02 Private header: back, profile, online status, more, search | Inspected | Distinct controls present; actual multiuser presence not verified | Audit online privacy and navigation | Two-device test pending |
| B.CH.03 Message rows: incoming/outgoing, sender, dates, time, grouping | Inspected | Rows include escaped text, time, seen state | Verify long text, edited/deleted state, grouped rendering, delivery feedback | Source inspected; real device/visual checks pending |
| B.CH.04 Reply preview and cancellation | Implemented | Reply retained stale text or deleted message | Refresh reply from latest row; clear deleted/missing target | Regression callback passed; native candidate pending |
| B.CH.05 Context menu: reaction, more emoji, reply, copy, info, forward, edit, pin, star, select, hide/delete | Implemented | Delayed information and mutation results could open/close unrelated overlay | Bind async action to current conversation, navigation sequence and originating overlay; suppress stale errors | Four focused chat regression callbacks passed; native/browser verification pending |
| B.CH.06 Forward/edit forms | Implemented | In-flight forwarding could continue after navigation | Check current context and overlay before each subsequent forward; do not close unrelated dialog | Syntax parsed; explicit multi-message race browser test needed |
| B.CH.07 Selection toolbar, bulk delete, pinned/starred strips | Inspected | Permission-specific menu present | Verify selection cap, disabled states, confirmations, blocked sender cases | Not separately visually reviewed |
| B.CH.08 Search, starred filter, history view, result pagination | Inspected | Separate search dialog and read-only history present | Review focus, empty/error states, keyboard, stale responses | Dedicated existing browser assertions; new race review pending |
| B.CH.09 Composer row: plus, textarea, emoji, send | Inspected | Existing compact composer and action-sheet geometry helpers | Audit all widths, touch, multiline, disabled send and keyboard | Existing geometry tests; screenshots/real keyboard pending |
| B.CH.10 Plus menu: group tools/poll, live link, game-room link, scheduled event, privacy, synthetic audio | Inspected | Source defines scope-specific actions; no generic file upload promised | Verify each supported option; inspect alignment and focus return | Existing tests cover deferred share responses; visual review pending |
| B.CH.11 Emoji/sticker picker | Inspected | Tabs and category picker present | Audit touch target, overflow, insert limits, draft retention | Existing layout coverage; direct inspection pending |
| B.CH.12 Voice-note preview | Testing required | Synthetic audio only in private pilot | Check start/stop/permission denial/playback/cancel; do not expose unsupported real uploads | Real-device validation pending |
| B.CH.13 Group chat scroll, incoming refresh, older history | Testing required | Prior scroll retention change and tests inherited | Verify slow network and two accounts with scroll anchor | Real-time visual and delivery evidence pending |
| B.CH.14 Private inbox: filters, previews, unread, timestamps, search, empty state | Testing required | Pass2 branch has separate session-refresh fixes not yet reconciled here | Reconcile guarded refresh implementation with current app source | Cross-account multiuser scenario pending |
| B.CH.15 Profile preview, participants, room info, notifications, report/block | Testing required | Controls present in source; exact permission matrix not yet audited | Test each nested route and safe moderation action | Host/participant/block cases pending |
## Track A/C — ROOMVERSE
| Component / location | Status | Finding | Improvement / next action | Test evidence / limitation |
|---|---|---|---|---|
| A.01 Entry in Profile and room settings | Testing required | Account allowlist required | Revalidate disabled/denied UI and draft return | Earlier 24-configuration browser run passed |
| A.02 Identity form: name, description, emblems, language, visibility, room link | Implemented | Room-link checkbox could carry consent across rooms; prototype keys possible | Reset consent on room change, whitelist own emblem keys | Focused tests passed; candidate browser pending |
| A.03 Public search, applications, approval, withdrawal | Implemented | Current branch already contains transactional membership APIs and UI | Preserve concurrent implementation; review queue, capacity, block, cooldown and privacy | Earlier departure candidate CI green; current invitation candidate needs verification |
| A.04 Private invitations: candidate list, invite, accept, decline, revoke | Implemented | UI now clears cached pilot state on explicit denial; invitation nonce key captured before async request | Test recipient consent, retries, governor authorization, denied/pending states | Source reviewed; full end-to-end invitation verification pending |
| A.05 Departure and succession | Testing required | Confirmed departure UI and server retirement path present | Check account lifecycle, succession and dormant realms | Run 49444259756 both jobs successful; newest candidate pending |
| A.06 Treasury, actual level, progress | Inspected | Existing server-shaped balance and XP UI | Review resource cap, history, unlock feedback | Existing tests; economy mutation not implemented here |
| A.07 Landscape: forest, meadow, mountain, river, roads, plots | Implemented | Dashboard previously numerical only | Original lightweight responsive SVG and four accessible native disclosure controls, visibly labeled preview | Helper test passed; expanded browser test pending; no persisted territory/building state claimed |
| A.08 Actual territory ownership, map, construction locations | Not inspected | Preview is not game state | Define server-backed terrain/plot schema and deterministic map, link render to persisted state | No claim of implementation |
| A.09 Buildings: farm, sawmill, quarry, market, town hall, university, embassy | Not inspected | Must be separately designed | Build per roadmap with cost, queue, progress, production, locked/completed state and transaction tests | Pending |
| A.10 Economy: gold, food, wood, stone, collection, daily limits, ledger, capacity | Not inspected | Starting treasury exists; economy systems need staged audit | Implement server-authoritative transactions and playtest balance | Pending |
| A.11 Professions and contributions | Not inspected | Roadmap feature | Design roles, bonuses, restrictions and progression | Pending |
| A.12 Six civilization levels and visual progression | Inspected | Level display and thresholds exist | Connect actual buildings, unlocks and progression to server state | Game balance and visual progression pending |
| A.13 Government: governor, council, proposals, votes, elections, records | Not inspected | Interim succession is not a full political system | Implement electorate snapshot, permissions, deterministic settlement, tests | Pending |
| A.14 World map: geography, territories, boundaries, navigation, kingdom detail | Not inspected | Separate from local landscape preview | Persist tiles and test discovery and mobile interaction | Pending |
| A.15 Trade/diplomacy: offers, confirmation, history, treaties, alliances | Not inspected | Transactional multiplayer systems not audited | Test atomic resource swaps, permissions and concurrent acceptance | Pending |
| A.16 World events, seasons, cooperative goals, achievements | Not inspected | Roadmap feature | Build fair non-manipulative events; measure replayability | Pending |
## Remaining KruGo screen inventory
| Component / nested options | Status | Required review |
|---|---|---|
| Home: logo, search, categories, feed, live cards, preview, recommendations, skeleton/empty/error | Not inspected | Open every card and route; visually compare four widths, two languages, three palettes |
| Navigation: all five tabs, back, deep links, transitions, notifications entry | Testing required | Verify state restoration, focus, reduced motion, account changes |
| Live creation: banner, name, topic, description, permission, scheduling, error | Not inspected | Host/participant complete journey, validation and retries |
| Live room: seats, avatars, host/speaker, mic, status, compact controls, moderation, invitations, leave/reconnect | Testing required | Source and prior seat tests exist; independent two-device voice and actual visual test pending |
| Profile: photo, display name, username, bio, reputation, rating, chess stats, connections, citizenship, activity | Not inspected | Audit privacy-aware content and missing/empty states |
| Profile settings: edit photo/name, passwords, Telegram/connected accounts, language/themes, notifications, privacy, blocks, support, logout/delete | Not inspected | Inspect every nested option, validation, feedback and destructive confirmation |
| Chess: board, piece art, legal moves, captured pieces, clocks, match rules, invitations, result/rematch | Testing required | Prior synthetic browser coverage; actual two-device latency and reconnect required |
| Chess ratings, stats, history, draw/resign, practice | Not inspected | Verify rating calculation and history, permissions, visual states |
| Installation, onboarding, offline/slow network, auth recovery, account lifecycle | Not inspected | Audit service worker versions, device install, password recovery, access denial and data integrity |
| Moderation, admin, accessibility, performance, localization, themes | Not inspected | System-wide permission, contrast, keyboard and load audit |
## Execution and visual evidence
- Candidate source commit 608f4a424055820ada7f6e88c776de35d4380eb7; CI https://github.com/sherafgan0012/krugo/actions/runs/49444752653 (running at first check).
- No screenshots were actually captured/visually inspected in this pass. Browser test assertions are not aesthetic judgment. Next: capture synthetic fixture screenshots for chat composer/menu, profile, live room, founding, membership and landscape at 320/393/768/1280; inspect the actual images; save comparison evidence.
- Concurrent worker advanced this same branch from 620b0d8 to cac5294 (invitations) while initial inspection ran. The initial proposed batch stopped before writing; then files were re-read and updated with expected blob SHAs. Do not overwrite concurrent work or merge/deploy production.

## Follow-up — persistent territory, treasury and gathering
| Component | Status | Implementation and evidence | Remaining review |
|---|---|---|---|
| B.CH.14 inbox/event navigation refresh | Verified (native territory candidate) | Reconciled prior guarded session/request refreshes into active branch, preserving existing chat-stream login handling. Four targeted cases; native run 49516759320 integration/layout passed. | Multi-account device/latency tests |
| A.07 local terrain artwork | Implemented | Decorative landscape retained and clearly labeled, actual state is the 3×3 grid. | Screenshot-based visual assessment |
| A.08 persistent local plots | Verified (native territory candidate) | Nine ordered plots per kingdom; idempotent additive backfill, founding transaction insertion, member snapshot only, no fake fallback. Native integration + 24-configuration browser suite passed in 49516759320. | World-map allocation and construction queue still pending |
| A.06 treasury history | Verified (native territory candidate) | Member-restricted stable cursor ledger; loading/error/empty states, read-only entries, pagination, no operation IDs; native integration/browser passed 49516759320. | Passive production settlement and real-device review |
| A.10 daily gathering | Implemented, testing required | Four resources, 3 UTC actions per citizen, 10 base units, matching profession +5 when available, cap 5000, 1 rep/action, kingdom action XP cap 50/day, explicit confirmation and receipt. Native integration passed in 49517254269; latest UI/privacy candidate pending. | Full current layout, UTC boundary contention, profession selector/cooldown and balance playtest |
| A.11 profession selection | Not implemented | Reward recognizes existing stored profession but no selector or change API yet. | Implement cross-kingdom-safe choice/change cooldown before enabling profession controls |
| Privacy export | Implemented | Own action records exported, no nonce; latest native export test pending. | Verify account deletion/tombstone policy and retention before public release |

## Profession and chat invitation follow-up
| Component | Status | Evidence / remaining work |
|---|---|---|
| A.11 Citizen professions | Implemented | Four occupations, account-level 168-hour cooldown, server-side +5 bonus, nonce retries, current profession and reputation, RU/EN selection and confirmation. Domain 20/20 and UI 8/8 supplemental callbacks passed. Native integration run 49519083336 passed including transfer between kingdoms; exact browser verification pending. |
| B.CH.10 Composer invitation submenu | Implemented | Closing tools invalidates and clears invitation list; navigation and same-account session guards. Composer 8/8 supplemental callbacks passed. Latest native checks pending. |

## Construction milestone
| Component | Status | Evidence / remaining work |
|---|---|---|
| A.08 Plot occupancy | Implemented | Server building records bind to real saved plots via foreign key; dashboard renders individual building glyphs and occupancy/completion status. |
| A.09 Building catalog | Implemented | Five server-priced buildings, governor-only start, one queue per kingdom, unique slot/kind, explicit confirmation, costs and insufficient-resource feedback, bilingual cards. Native construction integration passed; latest responsive candidate pending. |
| A.09 Construction timing | Implemented | Ten-minute server clock, member-triggered completion, readiness and server-derived progress refreshed on opening/manual refresh; +20 XP exactly once. No automatic timer/production simulation promised. |
| A.10 Treasury | Implemented | Construction costs debit wood/stone atomically with immutable ledger entries, retry protected. Native ledger reconciliation passed. |
| A.10 Passive production | Not implemented | Build production starts next UTC day after completion in next milestone; market trade and town hall governance remain unavailable. |
| Privacy export | Implemented | Own initiated construction history excludes nonce and other members' records. Latest exact-candidate verification pending. |
