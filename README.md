# CodeMisa

CodeMisa is a Next.js application with a static MISA chat interface and API routes for chat, code generation, image generation, and file uploads.

## Configuration

Set environment variables in the local environment or in the Vercel project settings:

| Variable | Used for |
| --- | --- |
| `GEMINI_API_KEY` | Chat replies and fallback generation through Gemini 3.5 Flash Lite |
| `OPENAI_API_KEY` | Preferred provider for code and image generation when available |
| `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` | Google sign-in |
| `NEXTAUTH_SECRET` | NextAuth session signing |

Chat replies use `GEMINI_API_KEY`. Code and image generation try OpenAI first when `OPENAI_API_KEY` is configured; if OpenAI is unavailable or rejects the request, they fall back to Gemini. When an OpenAI request succeeds, Gemini is not called for that request. Gemini image generation requires the `gemini-2.5-flash-image` model to be available to the configured key.

## Run locally

```sh
npm ci
npm run dev
```

Open [http://localhost:3000/chat.html](http://localhost:3000/chat.html). Run `npm test` for the focused chat API tests and `npm run build` to verify a production build.
