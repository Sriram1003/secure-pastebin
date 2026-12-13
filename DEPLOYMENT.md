# Neon and Vercel deployment

Production is deployed at https://aganitha-pastebin-lite.vercel.app in Vercel team `sriram1003s-projects`, project `aganitha-pastebin-lite`. The connected Neon resource is `aganitha-pastebin-lite-db` in Singapore (`sin1`). Vercel provisions the database credentials as server-side environment variables; `APP_URL` is set to the stable production alias. The source is a private GitHub repository at https://github.com/Sriram1003/aganitha-pastebin-lite. The official exercise contract remains unavailable, so API behavior in the README is provisional.

The database was provisioned through the Vercel Neon integration, then the initial schema in `db/schema.sql` was applied with `npm run db:migrate`. Builds do not mutate the database. The Vercel project uses the Next.js framework, Node.js 22.x, `npm ci`, and `npm run build`. Serverless functions are configured for Singapore in `vercel.json`.

To deploy an authorized update from this local checkout:

1. Review changes and run `npm test`, `npm run typecheck`, and `npm run build`.
2. For a schema change, add a versioned migration and apply it to the authorized Neon database before deploying compatible code. Do not reuse the initial migration as a destructive upgrade.
3. Run `vercel deploy --prod --yes --scope sriram1003s-projects` from this directory. Confirm the stable alias and `GET /api/healthz` after deployment.
4. Run the create, view-limit, TTL, and escaped-text checks described in `VERIFICATION.md`. Use a dedicated Neon branch/database for the opt-in integration test suite.

The Vercel Neon connection populates `.env.local` locally for development. This file and `.vercel/` are ignored by Git. Never put connection strings into screenshots, recorded demos, shell transcripts, or issue reports. Keep the GitHub repository private and give reviewers access separately. If Vercel deployment protection is enabled later, ensure reviewers can reach the public app URL.

The app has no authentication or rate limiting. Anyone who obtains a link can consume a view. Do not use it for secrets. TTL denies access but does not physically delete rows. Consider abuse protection and a retention policy before broader public use.

Rollback: restore a previous Vercel deployment compatible with the current schema. Do not drop the table as part of rollback.

Suggested private walkthrough: create a paste, copy/open the link, show a one-view paste becoming unavailable, explain the conditional update and TTL predicate, show safe text rendering, and present actual test results alongside the unverified official-contract assumptions.
