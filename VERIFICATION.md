# Verification record

Checked on 2026-12-13 in the local workspace and against the public Vercel deployment.

| Check | Actual result |
| --- | --- |
| `npm test` | 34 passed, 2 skipped. The skipped tests require `NEON_TEST_DATABASE_URL` for a dedicated, migrated Neon test database. |
| `npm run typecheck` | Passed. |
| `npm run build` | Passed locally; the Vercel production build also completed successfully with Next.js 16.5.1. |
| Neon schema | `npm run db:migrate` completed against the newly provisioned database. |
| Public health | `GET https://aganitha-pastebin-lite.vercel.app/api/healthz` returned 200 and `{"ok":true}`. |
| Public one-view paste | Create returned 201; first HTML visit returned 200; second returned 404. |
| Live concurrent final view | A one-view paste received 25 concurrent API reads: exactly one returned 200 and 24 returned 404. |
| Safe text rendering | Literal `<script>alert(1)</script>` was HTML-escaped in the first HTML response. |
| Public TTL | A paste with `ttl_seconds:1` returned 404 from the API after a two-second wait. |
| Official evaluator contract | Not verified: the linked exercise API contract was not recoverable from the two supplied screenshots or referenced conversation. |

The PGlite tests execute the production schema and SQL, including a 25-call final-view test. PGlite serializes those statements; the separate live HTTP concurrency check exercised the deployed application and Neon database. The opt-in Neon integration tests were not run because no separate test database URL was configured. Public smoke tests used only short-lived test pastes in the production database.
