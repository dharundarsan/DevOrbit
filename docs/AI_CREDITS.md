# AI credits

Contextual article AI uses Cloudflare and server-managed credits. There is no payment gateway, checkout, pricing, subscription purchase or trial flow in this implementation.

## Configuration

Keep MONGODB_URI, CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AI_TOKEN configured on the server.

PRO_AI_MONTHLY_CREDITS sets the default monthly allocation for Pro accounts (100 by default). It is a credit count, not a currency amount.

Grant Pro access through trusted Supabase app_metadata:

    {"plan":"pro","ai_monthly_credits":100}

An optional plan_expires_at ISO timestamp expires Pro access. The per-account ai_monthly_credits override is optional; zero is valid. Only trusted administrators can change app_metadata. Editable user_metadata, profiles, client requests and local storage never grant Pro or credits.

## Accounting

- Each UTC calendar month has a separate persisted account balance.
- Total, used, remaining and next reset date are returned by GET /api/v1/article-ai/access.
- The monthly allocation is fixed when that month's balance is first initialized. Changing the default or metadata affects subsequent months; an administrator can adjust the current private MongoDB record if needed, keeping total = used + remaining.
- Ask, Explain, Quiz and follow-up responses each cost one credit.
- A credit is atomically reserved before Cloudflare inference, preventing simultaneous requests from overdrawing the account.
- A successful nonempty response consumes that credit. Provider failures, empty responses and canceled requests refund it.
- Balances can temporarily include an in-flight reservation. Refresh credits after stopping a request to retrieve the settled balance.
- Invalid selections and failed access checks consume no credits. Free/guest accounts receive zero credits and cannot invoke contextual AI.
- Highlights, Vault saves and saving revision cards do not consume AI credits.

## UI

Web and mobile readers and account settings display total, used and remaining AI credits. Sending questions is disabled when the remaining balance is zero. Successful requests refresh the balance. Opening the AI panel or manually refreshing checks the latest balance without periodic polling.

Pro accounts are granted administratively for now. There are no payment collection routes, SDKs or webhook handlers. Existing historical payment/trial records, if any were created in an earlier deployment, are ignored; no production database records are deleted by this change.

## Tests

    npm test
    npm run test:article-ai:browser
    node tests/credits.browser.js
    npm run build

The credit tests cover concurrent deductions, refunds, zero balances, account isolation, calendar-month resets, and rejecting forged client entitlement claims. UI tests use mocked provider replies; no real Cloudflare inference is performed by tests.
