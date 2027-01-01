# DevOrbit Admin

Run `npm run dev` from the repository root. Visit [the demo](http://127.0.0.1:5173/admin/demo) to explore without credentials. Sample changes live in session storage for this tab. Use Settings → Reset demo to restore the examples. The aggregate charts and totals in the demo are illustrative.

## Live account management

1. Configure APP_ORIGIN, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, MONGODB_URI and optionally MONGODB_DB in the server environment. APP_ORIGIN must match the web origin, including port.
2. Set DEVORBIT_ADMIN_EMAIL to the single verified owner email. Optionally set DEVORBIT_ADMIN_ID to require the same Supabase UUID as well. A missing email denies everyone. Run `npm run admin:check` with the server environment to check directory access, the verified owner and database reads without modifying records.
3. Restart the server. Sign in with a verified, listed account through the normal DevOrbit login. Choose Admin Console in the account menu or open [/admin](http://127.0.0.1:5173/admin).

The workspace directory lists real MongoDB workspace and profile IDs plus accounts seen at sign-in. Email, sign-in details and Supabase plan information are cached from verified sessions in admin_accounts. Older workspaces show an unknown plan until the user returns or an administrator explicitly grants access. Verify IDs before making changes. Profile names alone are editable. MongoDB access overrides apply to web and mobile article AI and remain effective across sign-ins.

Optional SUPABASE_SERVICE_ROLE_KEY enables the complete Auth directory and suspension. It also enables the existing account deletion feature. When configured, new plan assignments for users without a MongoDB override update Supabase app metadata. Existing overrides stay managed in MongoDB. Keep all server credentials private.

The live overview, user search, filters and CSV export cover one directory batch of up to 100 users. Use the batch links to move between results. For a specific account, enter its full UUID in the top search box. Account details show learning counts without private workspace text. System Health checks API and database connectivity and shows which integrations are configured.

The console grants manual Free or Pro access. It does not collect payments, issue payment refunds, renew subscriptions or cancel external billing. Pro access can have a UTC expiry. Existing monthly balances stay fixed when the allowance changes. Use AI Credits to adjust the current UTC month for Pro users. See [AI credit accounting](AI_CREDITS.md). There are no purchased or bonus wallets.

Each confirmed adjustment changes total and remaining together and appends an audit entry to the same article_ai_credits document. An unexpected balance, duplicate request or changed month is rejected. Refresh and review the ledger before retrying a failed request. Suspension and reactivation use Supabase Auth bans. Access and ban requests create admin_actions records before the provider call. If a record remains Pending, check the account in Supabase before repeating the change. The audit view returns the latest 100 credit adjustments and 100 account actions. It does not show individual AI questions.

## Analytics

The Analytics and AI Operations pages read the protected `/api/v1/admin/analytics` endpoint. Counts cover the full directory. Signup dates and each account's last sign-in come from available Auth records. Last sign-in counts are not daily active users. The directory can contain older workspace IDs without either date.

The dashboard reports six UTC calendar months of credit usage and up to 90 days of daily activity. New AI reservations increment feature counts in the same write as credit consumption. Refunds reverse those counts. Older balances lack feature and refund detail. Untracked use is included only in monthly totals. Analytics never stores prompt text. Use Refresh to fetch the latest counts.

## Design previews

The demo and Stitch previews are available in development only. Production navigation contains live sections only. No preview can publish, send, charge or modify production data.

## Verification

- `npm test` runs the admin API fixture tests and existing unit tests.
- `node tests/admin.mongo.js` uses a disposable local database and test identities to check subscription and credit changes through the learner API.
- `node tests/admin.browser.js` checks client-side navigation, chart dimensions, admin API fixtures, mobile widths and JSX previews with Playwright.
- `npm run build` builds the web app including the separate admin entry.

