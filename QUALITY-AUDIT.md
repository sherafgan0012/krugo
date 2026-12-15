# Continuous quality audit — 15 December 2026
Baseline: 4969767a1173193f396eb98b90b8d82d942d1a91 from development/roomverse-krugo. Isolated branch: dev/continuous-audit-20261215.
## Evidence-backed findings
- ROOMVERSE: inspected the founding input, server-authoritative treasury, transaction, account gate, membership constraints, and route registration. Invalid UTC input (null/boolean/object coercion) was reproducible and is now rejected; regression cases added. No claim of comprehensive security review.
- Existing KruGo: inspected server-wide no-store policy and public-shell service worker allowlist. Authenticated API URLs are not in that allowlist. Browser evidence: earlier CI integration succeeded, but the layout job failed at 393 px Russian scheduled-broadcast preview after passing 320 px RU and EN. A selector correction is present in baseline; its new full run is unverified.
- Inspect the rate limiter's remoteAddress key on the actual reverse-proxy topology before public release; shared-proxy throttling is a risk, not a confirmed live defect. Do not trust arbitrary forwarded headers.
- Target scores are not assigned: performance, accessibility, visual consistency, real-device synchronization, production readiness and full security coverage have insufficient evidence.
## Gate
No public release. Preserve main, pilot-off flags, and existing functionality. Native test, integration, and browser matrix on the exact candidate SHA are required.
