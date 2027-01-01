# Field Estimate

Talk through a job on site. Claude turns it into an estimate, asks about missing details, and the app makes a customer PDF.

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local` and add your Claude API key.
3. `npm run dev`, then open http://localhost:3000

Voice typing uses the browser's Web Speech API (Chrome, Edge, Safari). On a phone it needs HTTPS, so test there on a Vercel deployment.

## Where things are

- `app/api/estimate/route.ts`: the Claude prompt and call
- `lib/estimate.ts`: the data model and all the math
- `lib/use-speech.ts`: the Talk button
- `components/`: chat, preview and PDF

Nothing is saved. Refreshing the page starts a new estimate.
There is no login, so anyone with a deployed link can use your Claude API credits.
