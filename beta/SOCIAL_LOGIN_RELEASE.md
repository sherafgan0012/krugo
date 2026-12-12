# Social login release gate — 2026-12-12

Current deployment: Render application and Neon PostgreSQL, foreign infrastructure; technical pilot for fictional profiles and simulated activities, 18+. No real identity processing or public launch authorized.

Completed: Telegram and Yandex authorization routes, fixed callback origins, PKCE, one-time state and browser cookie, existing-account password reauthentication, consent UI, keyed subject storage, unlink/deletion/export integration, bilingual controls, automated tests. Provider secrets are kept in environment configuration. Actual provider sign-in has not been tested.

Release checklist (open):
- Establish the legal data controller and a contact for rights requests. Confirm applicable lawful basis and Russian localization, cross-border transfer, authentication provider rules, notifications and any other obligations with qualified advice.
- Choose compliant database and application hosting, document primary collection and data flows, retention, backups, incident response, access controls and migrations. Do not copy real data into foreign test environments. Confirm cost before provisioning.
- Publish final privacy disclosures and required separate consent. The draft legal.html section describes dormant functionality only.
- Test authorization, denial, state mismatch, invalid signature, cross-account linking, unlink, deletion, normal login and Android/browser return flow using permitted consenting test identities. No administrator account linking.
- Enable YANDEX_ID_PRIVACY_APPROVED and TELEGRAM_ID_PRIVACY_APPROVED only after approval; activate provider feature flags separately and verify. Keep VK disabled. No public sign-up via external providers in this phase.

References:
https://www.consultant.ru/document/cons_doc_LAW_511584/ (Ministry clarification of Article 18(5), 152-FZ as amended by 23-FZ, effective 2025-07-01)
https://core.telegram.org/bots/telegram-login
https://yandex.ru/dev/id/doc/ru/codes/code-url

This checklist is not a legal compliance determination.
