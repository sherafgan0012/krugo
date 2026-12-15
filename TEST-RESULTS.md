# Test results
15 December 2026
## Current audit changes
- Reproduced utcDay(null) and utcDay(false) returning 1970-01-01 on inherited source.
- 16/16 date checks passed in isolated JavaScript evaluation of the fetched and patched module: four accepted inputs and twelve invalid cases. node:crypto was stubbed and not exercised.
- Re-read committed module and regression file. All eight ROOMVERSE test callbacks passed using a V8 compatibility harness with mock node:test/assert and crypto, including mocked migration/guard tests. First harness attempt incorrectly handled assert.rejects(Promise); corrected harness passed all eight. This is supplementary evidence, not native Node or real PostgreSQL verification.
- Fix: 9e84ec9b7a21810abfecc0951c045f5c1e56778b; regression tests: b28bb25844d0c1368dd36d07c86170221dece896.
## Inherited CI evidence independently queried
Run https://github.com/sherafgan0012/krugo/actions/runs/49440720890: npm run check and npm run test:integration succeeded. Layout job 152189163499 failed after PASS 320 ru and PASS 320 en; actual heading "Об эфире", expected "Fictional scheduled game". Baseline already includes a selector correction, which still needs verification.
## Not run in this session
Native full checkout/build, actual Playwright render, PostgreSQL, screenshots and real devices. Local git clone unavailable: DNS resolution failed. No push-triggered workflow returned for the audit test commit when checked. No claims of visual scores or release readiness.
