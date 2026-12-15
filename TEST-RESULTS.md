# Test results — pass 2, 15 December 2026
## Inherited native CI (verified via GitHub API)
Baseline 8b4e73b: https://github.com/sherafgan0012/krugo/actions/runs/49441806102 — integration succeeded; layout failed in roomverse-layout.cjs at mountain radio check. 320 RU orange/cream/premium passed. Not an all-green release candidate.
## New code evidence
- 17/17 initial supplemental V8 test callbacks passed: 10 ROOMVERSE domain/guard/discovery API, 4 UI helpers, 3 deferred session/inbox cases. JavaScript syntax parsed for changed app/UI/worker, package JSON valid. Node crypto and test/assert/fs were stubbed in this harness; no real PostgreSQL/browser.
- After review, all 4 session refresh callbacks passed, including explicit vs navigation snapshots and same-account re-login.
- After discovery implementation, all 6 UI callbacks passed, including safe encoded query/cursor, unknown emblem keys, search concurrency, paging dedupe and closed-view result suppression. JS parsed for UI/worker/new browser test. Unique cumulative callback count: 20 (10 domain + 6 UI + 4 session).
- Browser regression expanded: public listing escaped, search empty state, return preserves founding identity, emblem and room attachment; existing radio selection/assertions retained. This new browser script has not yet been executed to completion in this session.
## Candidate CI
First batch: https://github.com/sherafgan0012/krugo/actions/runs/49442116707 (in progress when checked).
Session review: https://github.com/sherafgan0012/krugo/actions/runs/49442199167 (in progress when checked).
Discovery candidate e44cb6f: https://github.com/sherafgan0012/krugo/actions/runs/49442320281 (queued when checked).
## Blocker
Local git ls-remote failed DNS: Could not resolve host github.com. GitHub connector read/write and Actions available. No native local full checkout, no screenshots or database instance used this session. CI must complete on exact candidate source; do not treat supplemental evidence as full verification.

## CI follow-up, candidate e44cb6f
GitHub Actions run 49442320281 integration job completed successfully: native npm run check and npm run test:integration on disposable PostgreSQL both passed; integration suite 19/19. Layout job in_progress. See https://github.com/sherafgan0012/krugo/actions/runs/49442320281. Full production release remains blocked on unresolved milestones and real-device validation.
