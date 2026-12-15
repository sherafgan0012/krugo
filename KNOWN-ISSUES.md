# Outstanding issues
- Release gate: inspect current full CI and actual screenshots; do not mark visual design verified from source alone.
- Reconcile earlier isolated pass2 session-refresh safeguards into the current branch after checking concurrent code.
- Complete two-device chat delivery, chess move/clock and voice/reconnect checks; review all chat menu options and compact composer keyboard.
- Verify latest invitation/approval/withdrawal/departure/eligibility/privacy in synthetic multiuser tests. Account suspension/export and full lifecycle audit remain open.
- Landscape is explicitly a preview, not persisted map; actual terrain, building plots, buildings, economy, professions, politics, world map, trade and events outstanding.
- Profile nested settings, authentication, moderation, notification behavior, physical installation, accessibility and performance require individual audit.
- Preserve pilot off and main unchanged. No known-critical-free claim.

## Follow-up status
- Previous micro candidate 49444752653: integration and layout passed. Territory/ledger/session-refresh candidate 49516759320: both passed. Gathering candidate 49517254269 integration passed; layout was still running when last inspected. Latest privacy/nonce/export changes need their exact-candidate CI.
- Local plot grid and daily actions now implemented; still missing profession selection/cooldown, passive production, transactional building queue, visual actual buildings and world map.
- Need two-device real-time chess/chat/voice, manual screenshot review, account lifecycle/privacy and release validation. Pilot remains off. No deploy.

## Profession checkpoint
Previous gathering candidate 49517436514 integration and layout both passed. Profession candidate 49519083336 integration passed; layout pending when checked. Latest combined candidate ae2928e awaiting full CI. Building queue, passive production, world territory and actual device/visual review remain outstanding.

## Construction checkpoint
- Previous combined profession/chat run 49519177975: integration and layout both passed.
- Construction base run 49519895490 and progress run 49519962000 integration both passed. Latest full candidate 77a54d5 (49520179812) queued at last check; browser jobs pending. Verify before release.
- Building completion currently requires a member to press Complete after refreshing server readiness; no auto-completion, ticking countdown, building demolition/upgrades or passive production yet. Market/town hall do not unlock unimplemented trade/governance.
- Physical-device multiplayer and manual screenshot review remain open; keep private pilot disabled and main/production untouched.
