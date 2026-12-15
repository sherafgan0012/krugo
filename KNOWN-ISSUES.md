# Known issues — pass 2
| Priority | Issue | State |
| --- | --- | --- |
| Release gate | Full browser matrix: earlier ROOMVERSE layout failed after 320 RU palettes at emblem input click. Native visible radio change proposed; rerun all widths, languages and themes | Pending CI |
| Release gate | Account suspension/deletion/export and governor succession for permanent memberships | Open |
| Release gate | Real two-device chat, voice, chess latency/reconnection, notifications | Open |
| Release gate | Render revision differences reported in inherited progress, not rechecked this session | Open |
| High | Stale event and inbox requests can cross sessions or replace newer data | Targeted guard fix; supplemental tests passed, native CI pending; wider audit still open |
| High | Room attachment consent could persist into another room; pilot denial could leave cached state | Targeted fix; supplemental tests passed |
| Medium | Invalid non-date UTC inputs coerced into epoch | Fixed, native CI pending |
| Medium | Public discovery UI absent at candidate baseline | Implemented read-only with tests; native browser check pending |
| Feature | A3 membership applications/invites, lifecycle, rest of ROOMVERSE A4–A27 | Open |
| Investigate | Shared reverse-proxy rate limiting, accessibility, live layouts, service-worker upgrade on real devices | Open |
No claim that there are zero critical bugs or security vulnerabilities.
