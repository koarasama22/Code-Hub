# ZENO AI

A public AI workspace with AI Chat, AI Agent, and Model Lab.

## Public API security

AI Chat and AI Agent call the OpenAI Responses API through a server-side Next.js route. The OpenAI API key is never sent to the browser.

The public API route requires all of the following:

- Same-origin request validation.
- Upstash Redis-backed shared rate limiting.
- 5 requests per IP per minute.
- 20 requests per IP per rolling 24-hour window.
- 100 requests across the whole site per rolling 24-hour window by default.
- 16 KB request body limit, 4,000 characters per message, and 10,000 characters per conversation.
- Maximum 350 output tokens and a 25-second upstream timeout.
- OpenAI response storage disabled with `store: false`.
- Fail-closed behavior if Redis rate limiting is unavailable.

These limits reduce abuse and bound usage, but they do not guarantee zero cost or prevent all distributed abuse. Monitor API usage and billing. Do not publish the API until all required environment variables are configured and a test deployment succeeds.

## Required Vercel environment variables

Set these in the Vercel project for the Production, Preview, and Development environments as appropriate:

- `OPENAI_API_KEY`: OpenAI project API key. Keep it server-side only.
- `UPSTASH_REDIS_REST_URL`: HTTPS REST URL for an Upstash Redis database.
- `UPSTASH_REDIS_REST_TOKEN`: Upstash REST token. Keep it server-side only.

Optional:

- `OPENAI_MODEL`: Defaults to `gpt-6-luna`.
- `OPENAI_DAILY_REQUEST_LIMIT`: Defaults to `100`. Use a positive integer.
- `RATE_LIMIT_SALT`: Optional random secret used to hash IP identifiers. If omitted, the Redis token is used as the salt.

After setting environment variables, redeploy the Vercel project. If Redis is not configured or becomes unavailable, the public API returns HTTP 503 rather than accepting unmetered requests.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000. Local API testing also requires the environment variables above.

## Deployment

Set the Vercel project root directory to `Code/ZENO-AI` and use the Next.js preset. Configure the environment variables before enabling public AI access.
