# KruGo development report — 15 December 2026

## Release status

Development only. **Do not merge or deploy until the full browser layout suite passes and two-device checks are complete.**

Base main commit: `5889e9dfacfdde75ca217d9282789a45266911cd`. Main was checked and remained unchanged at the time of this report. All changes are isolated on `dev/krugo-stability-20261215`. No credentials, production configuration, billing plans or paid services were changed; no existing features were removed.

## Implementation and verification log

| Commit | Area | Result |
|---|---|---|
| 1252350 | Test stability | Stop game polling and stream while exercising synthetic board fixture; syntax checked, subsequent CI advanced past original board failure. |
| f942c9f | Group and private chat | Discard obsolete responses, guard read markers and errors, and prevent stale cleanup from unlocking a newer request. Six targeted regression cases passed. |
| 71be6c2 | Navigation test | Leave full-screen room before clicking main navigation. |
| d78ec54 | Chess synchronization | Ignore obsolete action results and errors; immediately refresh authoritative state after a current rejected action; never automatically replay the move. Five targeted cases passed. |
| b483081 | Voice controls | Reset microphone and outgoing track when the input ends externally; ignore outdated stream events; expose mute state accessibly. Five targeted cases passed. |
| 17ef5c0 | Room test | Disambiguate game-room creation button without removing an assertion. |
| 083859f | Room creation | Guard delayed submission against unrelated dialog/navigation changes, prevent retry after an acknowledged successful create, and separate submit/cover errors. Eight targeted cases passed. |
| 8e70d1e | Home/room test | Follow broadcast poster → preview → explicit join in both affected flows. |
| dac2b3f | Composer/mobile | Bound action-sheet height relative to its actual anchor and visual viewport; ignore outdated invitation results. Six targeted cases passed. |
| 435bbad | Reconnection | Refresh the open group, private conversation or club on foregrounding and network return; retain normal scroll anchoring. Five targeted cases passed. |
| 6cf521f | Inbox test | Keep the followed-creator fixture consistent with the server data used by background refreshes, rather than mutating client state alone. |

35 new targeted cases executed against extracted application functions with controlled mocks before functional commits; all are registered in the existing Node check command. Modified JavaScript was syntax-checked. Application asset and service-worker versions were updated for changed scripts. The latest full integration success observed before the final two commits was [run 365](https://github.com/sherafgan0012/krugo/actions/runs/49439365308), which included the composer improvements. Subsequent runs were still underway when the report was prepared. The browser suite had progressed from its initial chess failure through the room preview and to the followed-creators strip; the most recent fixture correction awaits CI verification. No assertion was intentionally disabled to obtain a passing result.

[CI for the latest code/test commit](https://github.com/sherafgan0012/krugo/actions/runs/49439532640)

## Remaining prioritized checklist

1. **P0 — Release gate:** Finish Chromium layout regression checks, diagnose any remaining failures, verify full unit and integration CI at final head. Do not equate mocked tests with browser/device tests.
2. **P0 — Real-time delivery:** Two-account tests for actual chat arrival latency, disconnect/reconnect, simultaneous sends and conversation switching. Group/private messaging still use polling (5 s / 3.5 s respectively); a transport redesign was not implemented. Assess authenticated SSE or another no-new-service solution, with polling fallback and load limits.
3. **P0 — Chess:** Verify both players' moves, clocks, reconnect, conflicting moves and stale-action recovery on separate devices. Existing chess stream remains in place. Actual end-to-end move latency and visual pawn changes have not been independently verified.
4. **P0 — Voice:** Real two-device microphone, mute, audio permissions, connection recovery, and iOS/Android behavior. No paid relay or third-party service was introduced.
5. **P1 — Composer/mobile:** Inspect plus/menu placement, keyboard open/close, long drafts, action sheets and overflow on small Android and iPhone screens, both languages and themes. Further visual refinements are pending.
6. **P1 — Room creation:** Check end-to-end creation/navigation/schedule/cover flows. A lost POST response before acknowledgement can still be ambiguous; true server-side idempotency is not implemented.
7. **P1 — Interface consistency:** Audit empty/loading/error states, spacing, touch targets, accessibility, and desktop/mobile parity. Do not remove functionality during cleanup.
8. **Release:** Review branch diff, pass all gates, then seek release authorization before merging to the auto-deploying main branch.

## Constraints / execution notes

Repository was accessed through the connected GitHub tools. Direct local clone was unavailable due to network resolution, so full browser and database integration checks rely on the existing GitHub Actions workflow. No production deployment or real-device testing was performed. The branch is a development candidate, not a fully verified release. This report is a snapshot; use the linked CI run for its current status.
