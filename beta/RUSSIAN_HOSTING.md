# Russian infrastructure preparation — KruGo
Status: planning only; no provider account or paid resource has been created. Public launch remains blocked.

## Proposed first environment
Timeweb Cloud, Russian region (Saint Petersburg preferred). Compare Selectel and Yandex Cloud if eligibility, contractual terms or support do not meet requirements. Request trial credit, then obtain a written quote for 2 vCPU, 4 GB RAM, 50 GB SSD, public IP, local backups and security support. Verify actual operator eligibility and processor contract before ordering.

Official references:
- https://timeweb.cloud/services/vds-vps
- https://timeweb.cloud/data-centers
- https://timeweb.cloud/docs/account-management/creating-account
- https://selectel.ru/prices/calculator/
- https://yandex.cloud/ru/docs/billing/concepts/trial-period

## Provisioning design (synthetic data only until legal clearance)
Russian VPS: HTTPS reverse proxy -> Node.js Express application (non-root, private loopback port) -> PostgreSQL (local socket/loopback only). No public PostgreSQL port. Restrict SSH to authorized access, use keys, firewall, OS patches, TLS, separate strong beta/admin credentials and least-privilege DB role. Disable external analytics; keep operational logs and encrypted backups in approved Russian locations with documented retention and destruction rules. Validate actual log/backup/support/subprocessor locations and legal requirements. Keep secrets out of GitHub. Source code may be deployed from GitHub without exporting user records; no real records in CI.

## Migration procedure
1. Establish lawful operator and processing arrangements, and classify chat under Russian law; see RUSSIAN_COMPLIANCE.md.
2. Get written provider confirmation of region, backup locations, processor agreement, security level/support and foreign individual eligibility.
3. Create isolated Russian staging environment, empty database and fresh credentials; initialize schema through existing migrations. Never copy foreign production records by default.
4. Run all unit and isolated integration tests, then authenticated EN/RU mobile acceptance tests with fictional accounts.
5. Verify HTTPS, firewall, backup recovery, permission boundaries, incident handling, service capacity and restore procedure.
6. If lawful migration of actual existing records is necessary, obtain separate approval and legal advice; don't export personal data or secrets to GitHub or third-party testing systems.
7. Do not remove private beta gate until legal, security and operator requirements are satisfied and owner explicitly approves launch.

## Operator eligibility
Russian FNS states foreign individuals generally need a valid temporary residence permit (including qualifying study-purpose residence) or permanent residence permit to register as an individual entrepreneur; ordinary temporary stay is not sufficient. Check actual immigration document and restrictions with counsel. NPD self-employment is not generally available to Pakistani nationals. Consider an eligible Russian LLC structure only after checking founder, management and immigration requirements. A hosting account as an individual does not establish a compliant operator.
Sources:
- https://www.nalog.gov.ru/rn86/news/activities_fts/16639482/
- https://www.nalog.gov.ru/rn04/news/activities_fts/16618357/
- https://npd.nalog.ru/
