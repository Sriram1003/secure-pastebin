# Verification record

Checked on 2026-12-13 in the local workspace and against the public Vercel deployment.

| Check | Actual result |
| --- | --- |
| `npm test` | 37 passed, 2 skipped. The skipped tests require `NEON_TEST_DATABASE_URL` for a dedicated, migrated Neon test database. |
| `npm run typecheck` | Passed. |
| `npm run build` | Passed locally; the Vercel production build also completed successfully with Next.js 16.5.1. |
| Neon schema | `npm run db:migrate` completed against the newly provisioned database. |
| Public health | `GET https://aganitha-pastebin-lite.vercel.app/api/healthz` returned 200 and `{"ok":true}`. |
| Public one-view paste after preview fix | Three HTML requests returned 200 without embedding or consuming the paste text. The first API read returned 200 with zero views remaining; the second returned 404. |
| Live concurrent final view | A one-view paste received 25 concurrent API reads: exactly one returned 200 and 24 returned 404. |
| Safe text rendering | The server HTML contains no paste text. The browser script places API text in `textContent`; its automated test used literal `<script>unsafe</script>` content. |
| Public TTL | A paste with `ttl_seconds:1` returned 404 from the API after a two-second wait. |
| One-minute TTL | A paste with `ttl_seconds:60` returned 200 before expiry and 404 after 62 seconds. |
| Open-page expiry | A live 25-second paste was opened in a browser. Without reloading, the page changed to “Paste unavailable” and removed the text at expiry. The browser-script test also passed. |
| Manual duration and mobile-sized viewer | The production form accepted 30 seconds. The viewer received about 24 seconds remaining after the creation-to-open delay, displayed the text, then cleared it at the deadline without reloading. |
| Skewed device clock | An automated browser-script test set the device wall clock far ahead; the paste remained visible until the database-provided remaining lifetime elapsed. |
| Official evaluator contract | Not verified: the linked exercise API contract was not recoverable from the two supplied screenshots or referenced conversation. |

The PGlite tests execute the production schema and SQL, including a 25-call final-view test. PGlite serializes those statements; the separate live HTTP concurrency check exercised the deployed application and Neon database. The opt-in Neon integration tests were not run because no separate test database URL was configured. Public smoke tests used only short-lived test pastes in the production database. After the link-preview fix, the local suite passed 37 tests with 2 skipped; typecheck and build passed. Vercel marked production deployment `1763859` ready. A new live test confirmed three preview-style HTML GETs did not consume a one-view paste, while the first API text read consumed it and the second was denied. The responsive check used a mobile-sized browser viewport, not a physical phone.
