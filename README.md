# Field Estimate

Talk through a job on site. Claude turns it into an estimate, asks about missing details, and the app makes a customer PDF.

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local` and add your Claude API key and a passcode.
3. `npm run dev`, then open http://localhost:3000

Voice typing uses the browser's Web Speech API (Chrome, Edge, Safari). On a phone it needs HTTPS, so test there on a Vercel deployment.

## Where things are

- `app/api/estimate/route.ts`: the Claude prompt and call
- `lib/auth.ts`, `app/api/login/route.ts`: the passcode
- `lib/estimate.ts`: the data model and all the math
- `lib/use-speech.ts`: the Talk button
- `components/`: chat, preview and PDF

Nothing is saved. Refreshing the page starts a new estimate.
The app stays locked until both `ANTHROPIC_API_KEY` and `APP_PASSCODE` are set. A login lasts 30 days. Changing either one logs everyone out.
