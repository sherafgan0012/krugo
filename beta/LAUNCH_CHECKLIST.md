# KruGo — private beta release gates

The live beta is invite-gated, 18+, fictional test data only. Do not remove the beta gate or invite the public to real meetings until the following are satisfied.

## Automated checks
- [ ] All unit checks and the isolated PostgreSQL integration workflow pass on the release commit.
- [ ] Add regression checks for any discovered failures before release.
- [ ] Run concurrent join/capacity tests and abuse/rate-limit checks.
- [ ] Check session invalidation, password change, password recovery and account deletion.

## Manual acceptance (separate fictional accounts)
- [ ] Test mobile and desktop, English and Russian; test accessibility, keyboard navigation and small-screen forms.
- [ ] Registration, sign-in, guest conversion and persistence after logout.
- [ ] Open and approval-based joining; host acceptance, decline, capacity, leave, completion and deletion.
- [ ] Group chat, private messages, polls, read state, invitations, repeat activity, reminders and changed meeting details.
- [ ] Confirmed attendance, feedback visibility, report/hide and administrator review.
- [ ] Block/report flow and protection from non-member and non-admin access.
- [ ] Verify deployment rollback and restoration from an isolated backup.

## Public launch gates
- [ ] Confirm applicable privacy, data localization, retention, age and platform rules with qualified advice for the intended market and actual hosting/processing arrangement.
- [ ] Document data inventory and processors; publish understandable privacy notice, terms and community standards.
- [ ] Implement account deletion and export, password recovery, consent where required, moderation escalation, appeals and abuse prevention.
- [ ] Confirm actual administrator access is configured with a separate strong secret; never reuse the beta code.
- [ ] Review authentication, session handling, origin checks, security headers, dependencies, logs and rate limiting; obtain an independent security review.
- [ ] Select hosting and backup arrangements appropriate to the launch jurisdiction and anticipated load. Free-tier sleep/capacity is not a production availability commitment.
- [ ] Test a limited private pilot with fictional data, then determine whether a real-user pilot is lawful and operationally supported.
- [ ] Only enable public registration after explicit owner approval.

## Test execution
GitHub Actions workflow: .github/workflows/krugo-beta.yml. It creates a disposable PostgreSQL service, runs npm run check and npm run test:integration.
For local integration tests, supply TEST_DATABASE_URL pointing to an empty localhost database named krugo_test. The test refuses non-local or non-empty databases and never deletes deployed data.

Do not put real access codes, database credentials, private messages or personal user records in the repository or test logs.

## Image uploads (2.4)
- Private beta only: synthetic illustrations and non-identifying images, never real people or personal data. Confirmation is not a technical guarantee of anonymity.
- The original file stays in the browser; the server validates and re-encodes canonical JPEGs (1200×400 covers or 256×256 avatars, maximum 150 KiB), behind authenticated routes. The group banner uses up to five actual, unblocked participant avatars. Owners can remove pictures; moderators can inspect/remove them; export and deletion include stored images.
- Before real profile photographs are permitted: confirm Russian data-localization and legal operator arrangements, photo processing basis and notice/consent, appropriate permissions, reporting and moderation staffing, storage quotas, retention/backup erasure, review of risks from image content and metadata, and security testing. Never claim that these controls alone establish legal compliance.

## Invite-only installation pilot
- [ ] Verify manifest, icons, network-only service worker and install on actual Android/iOS devices.
- [ ] Use fictional profiles, synthetic images and simulated activities only; do not collect real personal data or arrange real meetings before resolving Russian localization, operator and security obligations.
- [ ] Configure the separate administrator access code before collecting pilot feedback. Feedback is one editable response per tester, exportable and deletable with the account.
- [ ] Confirm free-tier capacity and acceptable cold-start latency; no uptime guarantee.

## Code-free pilot limits
- Registration requires adult and test-only confirmation; the server caps live accounts at 50 by default (PILOT_ACCOUNT_CAP, maximum 100). Set PILOT_REGISTRATION=closed in the service environment to stop new guest and persistent registrations without affecting existing sign-ins. Share only with selected technical testers; anyone who obtains the URL may sign up while registration is open.
- Admin entrance is a link to the protected dashboard, not a way to self-assign administrator privileges. Configure a separate strong ADMIN_ACCESS_CODE in Render if not already configured.

## Private audio-note pilot
- Synthetic tones only, 1–15 seconds. No microphone, uploaded audio, or stored binary audio. Only the duration and message metadata are stored; playback regenerates a deterministic WAV locally. Existing private-chat access, deletion, and export apply. No forwarding or editing of test audio notes. Before enabling real voice capture, establish lawful recording/consent, bounded and validated media storage, retention/deletion, moderation/reporting, access control, and mobile testing.

## Private chat responsiveness
- Chat activity sharing is off by default, applies only within accepted private conversations, and is stored as a preference. Activity/typing signals expire in memory after 12/6 seconds; no last-seen timestamp or typing content is stored. The pilot uses bounded polling, not WebSockets; verify device behavior, blocking, opt-out and shared-host request capacity before release.
