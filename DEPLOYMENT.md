# Deploy to Neon and Vercel

These steps are instructions, not an assertion that deployment has occurred. External account access and approval of the target deployment are still required.

1. Create or select an authorized Neon project/database. Copy its connection string privately. Choose a region near the Vercel runtime. Use a separate database/branch for integration tests and preview deployments.
2. Put the connection string in local `.env.local` as `DATABASE_URL`. Run `npm run db:migrate`. This applies the initial table and index idempotently; it does not run destructive migrations. Later schema changes should use new versioned migrations.
3. Run `npm test`, `npm run typecheck`, and `npm run build`. Set `NEON_TEST_DATABASE_URL` to a dedicated migrated test database to run the live integration tests as well.
4. Create a **private** repository containing the source and lockfile. Review explicitly selected files before committing. Exclude `.env.local`, credentials, `.next`, `node_modules`, exercise screenshots, and confidential exercise material. Give reviewers access separately.
5. With account authorization, import the private repository into Vercel and select the Next.js framework preset. If importing a larger containing repository, set the root to this app directory. Use Node.js 22.x or a supported newer LTS, `npm ci` for installation, and `npm run build` for the build command. No static-export mode is supported.
6. Set server-side `DATABASE_URL` and `APP_URL=https://your-approved-domain` in Vercel for the intended environment. Do not prefix database variables with `NEXT_PUBLIC_`. Set a separate APP_URL for previews, or omit it to derive the request origin there. The database must be migrated before sending traffic; builds intentionally do not mutate the database.
7. Deploy after approving that account/project and application URL. If Vercel deployment protection blocks external evaluator requests, configure access deliberately for the approved deployment. Keep the repository private even when the app URL is reachable.
8. Verify `GET /api/healthz` returns 200 and `{"ok":true}`. Create an unlimited paste, open it, then create one with `max_views:1`: the first GET must succeed and the second must return 404. Test a short TTL and wait past it. Check literal `<script>` text in the browser. Run concurrency tests against a separate database, not reviewer data.

The initial app has no authentication or rate limiting. Anyone who obtains a link can consume a view. Do not use it for secrets. TTL is access expiry, not a guaranteed data-deletion schedule. Consider provider limits and abuse protection before broader public use.

Rollback: revert to a previous Vercel deployment compatible with this schema. Do not drop the table as part of rollback. Never put connection strings into screenshots, recorded demos, shell transcripts, or issue reports.

Suggested private walkthrough: create a paste, copy/open the link, show a one-view paste becoming unavailable, explain the conditional update and TTL predicate, show safe text rendering, and present the actual test results alongside the unverified official-contract assumptions.
