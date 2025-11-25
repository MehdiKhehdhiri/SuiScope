# SuiScope · Sui Transaction Explainer

SuiScope gives a human-friendly breakdown of any Sui transaction digest: Move calls, involved parties, gas usage, and on-chain objects touched. It runs as a small Next.js app with a single API route that fetches and parses transaction data from a Sui fullnode RPC.

## Features
- Paste a Sui transaction digest and get a plain-language summary
- Highlights Move calls, parties, gas totals, and object lifecycle (created/mutated/transferred/deleted)
- Copy-friendly pills for digests and addresses
- Responsive, glassmorphism-inspired UI with keyboard-friendly controls

## Stack
- [Next.js 14](https://nextjs.org/) (pages directory)
- [React 18](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [`@mysten/sui.js`](https://github.com/MystenLabs/sui/tree/main/sdk/typescript) for RPC calls

## Getting started
1) Install dependencies:
```bash
npm install
```

2) Set environment variables (create a `.env.local`):
```bash
SUI_RPC_URL=https://fullnode.mainnet.sui.io:443  # or your preferred fullnode
NEXT_PUBLIC_SITE_URL=https://suiscope.example.com # production domain for canonical/SEO (optional in dev)
OPENAI_API_KEY=sk-xxxx                         # required for AI chat
OPENAI_MODEL=gpt-4o-mini                       # optional, defaults to gpt-4o-mini
# OPENAI_BASE_URL=http://localhost:11434/v1    # optional for OpenAI-compatible hosts (e.g., Ollama)
```

3) Run the dev server:
```bash
npm run dev
```
Then open http://localhost:3000.

## Scripts
- `npm run dev` – start Next.js in development
- `npm run lint` – run ESLint (Next.js core-web-vitals config)
- `npm run build` – production build
- `npm run start` – start the production server
- `npm run dev` with `OPENAI_API_KEY` set to enable the chat panel

## How it works
- `/pages/index.tsx` renders the UI and posts digests to `/api/explain`.
- `/pages/api/explain.ts` validates the digest, queries the Sui RPC (via `lib/suiClient.ts`), and returns a parsed/annotated payload.
- `/pages/api/ask.ts` validates digest + question, re-parses the transaction, and asks the AI model for a grounded answer.
- `lib/parse.ts` turns the Sui transaction response into a consumable shape (Move calls, parties, object categories, gas totals) and produces a human summary string.
- `lib/validation.ts` centralizes digest validation helpers.

## Project structure (key files)
- `pages/index.tsx` – main page UI, form handling, rendering of stats, objects, and raw payload
- `pages/api/explain.ts` – API endpoint to fetch and parse a transaction by digest
- `pages/api/ask.ts` – AI chat endpoint (OpenAI-compatible)
- `lib/suiClient.ts` – Sui RPC client (override with `SUI_RPC_URL`)
- `lib/parse.ts` – parsing utilities to normalize Sui transaction responses
- `lib/validation.ts` – digest validation and normalization
- `public/suiscope-logo.svg` – logo used in header/footer

## API usage
Send a POST request to the API route with a digest:
```bash
curl -X POST http://localhost:3000/api/explain \
  -H "Content-Type: application/json" \
  -d '{"digest":"0x..."}'
```
Response:
```json
{
  "parsedTx": { /* parsed transaction */ },
  "explanation": "Party 1 successfully completed..."
}
```

AI chat:
```bash
curl -X POST http://localhost:3000/api/ask \
  -H "Content-Type: application/json" \
  -d '{"digest":"0x...","question":"Who paid gas?"}'
```
Returns `{ "answer": "..." }` when `OPENAI_API_KEY` is configured.

## Modifying the UI
- Styling lives in a `<style jsx>` block inside `pages/index.tsx` for quick iteration. You can move it to CSS Modules or a design system if preferred.
- The logo is loaded via `next/image` from `public/suiscope-logo.svg`.
- The layout is mobile-friendly via simple media queries at the bottom of the style block.

## Contributing
- Use Node.js 18+ and npm.
- Keep lint clean: `npm run lint`.
- For significant changes, add a short note to this README describing new behavior.
- Prefer small, focused PRs (UI tweaks, parser enhancements, docs).

## Deployment notes
- Ensure `SUI_RPC_URL` points at a reliable fullnode (default is mainnet public).
- Set `NEXT_PUBLIC_SITE_URL` in production so canonical tags point to the live domain.
- Run `npm run build` to verify before deploying.
