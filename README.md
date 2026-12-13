# Pastebin Lite

A small text-sharing app: write a paste, create a link, and optionally limit its lifetime or number of reads. Built with Next.js, TypeScript, and Neon PostgreSQL for Vercel deployment.

Keep this repository **private**. Do not include the exercise screenshots, confidential prompt, credentials, or submitted material in a public repository. The app is deployed at [aganitha-pastebin-lite.vercel.app](https://aganitha-pastebin-lite.vercel.app); the source repository remains private.

## Run locally

Use Node.js 22.13 or newer and npm. From this directory:

```powershell
npm ci
Copy-Item .env.example .env.local
```

Set `DATABASE_URL` in `.env.local` to your Neon PostgreSQL connection string, including `sslmode=require`. Leave `APP_URL=http://localhost:3000` for local use. Never use `NEXT_PUBLIC_` for database credentials.

```powershell
npm run db:migrate
npm run dev
```

Open http://localhost:3000. The home page can load without database configuration, but creation, reading, and readiness need a reachable, migrated database. There is no in-memory production fallback.

## Provisional API contract

The provided context establishes text sharing, optional TTL and view limits, and the recommended hosting stack. It does not expose the linked exercise's exact API specification or a recoverable previous architecture proposal. The following contract is an implementation assumption, **not a claim of official automated-test compliance**. Reconcile it with the official contract if that becomes available.

| Request | Success | Errors |
| --- | --- | --- |
| `GET /api/healthz` | `200 {"ok":true}` after querying the paste table | `503 {"ok":false}` if storage/configuration/schema is unavailable |
| `POST /api/pastes` | `201 {"id":"...","url":"https://host/p/...","expires_at":"..."}` (`expires_at` is `null` without TTL) | `400` invalid input, `503` storage/configuration failure |
| `GET /api/pastes/:id` | `200 {"content":"...","remaining_views":null,"expires_at":null,"remaining_ms":null}` | `404` missing, expired, exhausted, or malformed ID; `503` storage failure |
| `GET /p/:id` | `200` HTML viewer shell; browser JavaScript fetches the API to show text | `404` unavailable; `503` storage failure |
| `HEAD` on either read endpoint | `405`, no view consumed | `Allow: GET` |

Creation requires `Content-Type: application/json` and accepts:

```json
{"content":"Hello, world!","ttl_seconds":3600,"max_views":5}
```

- `content`: nonblank string, preserved exactly, at most 100,000 UTF-8 bytes. Null characters and unpaired Unicode surrogates are rejected because PostgreSQL text cannot represent them faithfully.
- `ttl_seconds` and `max_views`: optional integers from 1 to 2,147,483,647. Omit to disable that limit; explicit `null`, strings, fractions, zero, and negatives are rejected. Unknown fields are rejected.
- The form accepts a manually entered whole-number duration in seconds, minutes, hours, or days. TTL starts at paste creation, not when the link is shared or opened. The success message shows the exact database-computed expiry.
- Request JSON is bounded to 650,000 bytes, including chunked bodies. Invalid media types and oversized requests currently return 400.
- IDs contain 128 random bits, encoded as 22 URL-safe characters. They are unguessable links, not authenticated access controls.
- Read responses report remaining views **after** that request; the final permitted read returns zero. Unlimited values are `null`. Expiration timestamps are ISO timestamps in JSON.
- Either reached limit makes a paste unavailable. At `expires_at`, the paste is expired. The database clock is authoritative; no test-clock HTTP header is implemented.
- JSON errors use `{ "error": "message" }`, except the health endpoint. Unsupported methods use Next.js's 405 handling.
- `APP_URL` determines generated link origins; set it explicitly in deployment. Without it, the request URL origin is used, without trusting forwarded-host headers.

## Why a view is atomic

Every API read, including the browser viewer's fetch, executes the same single `UPDATE ... WHERE ... RETURNING` statement. The condition checks expiry and positive remaining views; the update decrements only a limited counter and returns the content. PostgreSQL locks the row and rechecks the condition after a competing update under its default read-committed isolation. Two requests cannot both consume a final view. There is no separate read-then-decrement race or process-local counter.

Expiry is measured at database statement start. A request beginning before expiry may finish after expiry. All reads, including unlimited pastes, use the same update for simplicity, so a heavily shared paste can serialize writes.

The HTML page checks availability without consuming a view and contains no paste text. Its browser script fetches the API once to display the paste, so standard link previews, including WhatsApp previews, cannot use the only view before a person opens it. JavaScript is required to read from the browser page. A scanner that executes JavaScript or requests the API directly may still consume a view. When a paste has a TTL, the script displays the deadline in the viewer's local time and removes its text from an already-open page at expiry. That timer uses the remaining lifetime reported by PostgreSQL and a monotonic browser clock, so an inaccurate phone clock cannot expire the open page early. The database still decides whether a new request may read it. Both read routes explicitly reject HEAD and disable caching. Successful database consumption counts even if the client disconnects before receiving the response.

## Safety and scope

All SQL values are parameterized. The viewer inserts browser content through `textContent` into a `pre` element; no Markdown, HTML execution, or dangerous HTML injection is used. The viewer applies a restrictive Content Security Policy, no-referrer policy, noindex, and no-store headers, including error responses. Creation uses React's normal safe text handling. Database exceptions and secrets are not returned to clients.

Expiration denies access and clears text from an open page with JavaScript, but cannot revoke text someone already copied, saved, or captured. It does not physically erase rows. An operator may separately remove expired/exhausted rows according to a retention policy; no cleanup job is deployed. No accounts, encryption at the application layer, abuse throttling, or edit/delete endpoints are included. This is a take-home implementation, not a hardened public anonymous hosting service.

## Verification

```powershell
npm test
npm run typecheck
npm run build
npm start
```

The default suite uses PGlite, an embedded PostgreSQL engine, to execute the real schema and production SQL. It covers creation, exact content preservation, validation, TTL, combined limits, exhaustion, safe rendering, cache headers, error sanitization, and competing promise calls. PGlite serializes requests; those tests **do not prove live PostgreSQL multi-session locking or Neon connectivity**.

To test Neon concurrency, migrate a dedicated test database and set `NEON_TEST_DATABASE_URL` in your shell, then run `npm test`. Two opt-in tests send independent Neon HTTP queries and clean up only IDs they created. They never fall back to `DATABASE_URL`. Keep this variable out of source control. See `VERIFICATION.md` for results actually obtained in this environment.

## Deployment and review

See [DEPLOYMENT.md](DEPLOYMENT.md) for the actual deployment and maintenance steps. Keep the source repository private and grant the reviewer access. Do not upload the confidential prompt or screenshots. A reviewer-facing conversation link and narrated video are separate submission items; this project does not fabricate those artifacts.

Technical references: [Next.js route handlers](https://nextjs.org/docs/app/getting-started/route-handlers), [Neon serverless driver](https://neon.com/docs/serverless/serverless-driver).
