# MentorAI

MentorAI is a production-oriented AI learning workspace built with Next.js, TypeScript, Prisma, Neon PostgreSQL, Gemini, Zustand, Mermaid, and Tailwind CSS.

It converts a topic or uploaded document into a complete learning experience with explanations, learning steps, diagrams, terms, quizzes, flashcards, question trees, and interactive AI branches.

## Features

- **Adaptive learning:** Generates topic-specific Pro-depth explanations, examples, prerequisites, and exercises.
- **Document understanding:** PDF, TXT, MD, and CSV uploads for both analysis and chat.
- **Visual learning:** Multiple Mermaid diagrams, SVG rendering, and selectable diagram regions.
- **Question trees:** Branching Chat and Agent conversations persisted in Neon.
- **Deep links:** Shareable `/session/[sessionId]/[branchId]/...` routes.
- **Persistent sessions:** Session payloads and chat nodes are saved to Neon and browser storage.
- **Retention controls:** 100 session limit and 50-node branch limit.
- **Themes:** Light, dark, system, Standard, and Apple Glass designs.
- **AI grounding:** Optional live Google Search grounding.
- **Export/import:** Complete `.json` session exports and imports.
- **Rich learning content:** Markdown, GFM, tables, checkboxes, LaTeX/KaTeX, ordered/unordered lists, and fenced code.
- **Practice submissions:** Quiz, text, checkbox, number, matching, and LaTeX-style answers persist to Neon and receive AI feedback.
- **Governed branch editing:** User edits are reviewed by Gemini before applying.
- **Branch management:** Create, edit, delete, restore, branch, and share question trees.
- **AI workspace dock:** Sidebar, floating, and fullscreen modes.
- **Responsive interface:** Desktop, tablet, and mobile layouts with sticky tabs and isolated panel scrolling.

## Recommended stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 App Router |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| UI animation | Motion |
| State | Zustand |
| Validation | Zod |
| Database | Neon PostgreSQL |
| ORM | Prisma 6 |
| AI | Google Gemini API |
| Diagrams | Mermaid |
| Themes | next-themes |

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- A Google AI Studio API key
- A Neon PostgreSQL database
- Optional: additional Gemini API keys for key rotation

## Installation

```bash
git clone https://github.com/umidjon-sharipov/mentor-ai.git
cd mentorai
npm install
```

Create the environment file:

```bash
cp .env.example .env
```

## Environment variables

```env
GEMINI_API_KEY=
GEMINI_API_KEYS=
GEMINI_MODEL=gemini-flash-lite-latest
DATABASE_URL=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### Gemini configuration

1. Open Google AI Studio.
2. Create or select an API key.
3. Set `GEMINI_API_KEY` to that key.
4. Optionally add multiple comma-separated keys to `GEMINI_API_KEYS`:

```env
GEMINI_API_KEYS=AIza-key-one,AIza-key-two
```

The primary key is `GEMINI_API_KEY`. `GEMINI_API_KEYS` is used as an optional rotation pool. The API route retries different configured models and keys when the provider returns 429, 503, timeout, or unavailable-model errors.

The default model is:

```env
GEMINI_MODEL=gemini-flash-lite-latest
```

When a model has quota or availability limits, set this to another model listed by the Gemini API for `generateContent`.

> Gemini requests are made only from server route handlers. API keys must never be placed in `NEXT_PUBLIC_*` variables or client components.

### Neon database

Create a Neon project and copy the pooled PostgreSQL connection string:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST.neon.tech/DATABASE?sslmode=require"
```

Do not commit `.env` or real credentials.

Initialize the database:

```bash
npm run prisma:generate
npm run prisma:push
```

## Run locally

The project does not need a separate server process for editing or building. Start the Next.js server only when you want to open the UI in a browser.

Start development mode:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Create an optimized production build:

```bash
npm run build
```

Start the production build:

```bash
npm run start
```

Run lint:

```bash
npm run lint
```

## Core routes

| Route | Purpose |
|---|---|
| `/` | Home workspace and AI composer |
| `/session/[sessionId]` | Saved learning session |
| `/session/[sessionId]/[branchId]/...` | Deep shared question branch |
| `/api/analyze` | Document/topic analysis |
| `/api/chat` | Chat and Agent responses |
| `/api/sessions` | Session create/list |
| `/api/sessions/[id]` | Session get/update |

## Architecture

### Session flow

1. A topic or document is submitted.
2. The server validates the request and extracts text.
3. Gemini produces structured learning data.
4. Prisma stores the session payload in Neon.
5. The browser stores the payload locally as an offline/refresh fallback.
6. Agent responses create UUID branch nodes.
7. Deep branches are synchronized to the session URL and database.

### Chat mode

- Direct answer
- Up to 3 focused follow-up questions
- No overview branch generation
- File upload and selected-text context

### Agent mode

- Direct answer
- Rich overview
- Up to 40 learning steps
- Multiple Mermaid diagrams
- Up to 40 terms
- Up to 40 quiz questions
- Up to 40 flashcards
- Up to 40 follow-up questions
- UUID branch URL and database persistence

## Persistence

Neon stores:

- Session title and subject
- Owner identity
- Full session payload
- Chat messages
- Branch ID
- AI mode
- Overview JSON
- Follow-up questions
- Creation and update timestamps

Browser storage stores:

- Session and branch fallback data
- Owner ID
- Theme and design preference

The application continues to function locally when Neon is temporarily unavailable.

## SEO and social sharing

The project includes:

- Open Graph metadata
- Twitter/X summary-large-image metadata
- Canonical URL
- Open Graph JPEG at 1200 x 630
- SVG and PNG favicon variants
- Apple touch icon
- PWA manifest
- Sitemap
- Robots rules
- Dynamic theme colors
- English document language

The public social image is:

```text
/public/og-image.jpeg
```

Set the deployed origin:

```env
NEXT_PUBLIC_SITE_URL=https://your-domain.example
```

After deployment, validate:

- `/robots.txt`
- `/sitemap.xml`
- `/manifest.webmanifest`
- `/og-image.jpeg`
- `/favicon.svg`

## JSON portability

Each session can be exported as JSON:

```json
{
  "version": 1,
  "exportedAt": "ISO timestamp",
  "sessionId": "UUID or CUID",
  "analysis": {},
  "chat": []
}
```

JSON can be imported from the home composer or session workspace.

## Deployment

Before deploying:

1. Set all environment variables in the hosting platform.
2. Never commit `.env`.
3. Set `NEXT_PUBLIC_SITE_URL` to the public HTTPS origin.
4. Run `npm run prisma:generate`.
5. Run `npm run prisma:push`.
6. Run `npm run build`.

The app can be deployed on Vercel or any Node.js platform supporting Next.js.

## Security

- Gemini keys remain server-side.
- Database credentials remain server-side.
- Uploaded documents are processed within server route handlers.
- Public session IDs should be treated as share tokens.
- Neon and the browser both enforce a maximum retained history.

## License

Add a project-specific license before commercial distribution.
