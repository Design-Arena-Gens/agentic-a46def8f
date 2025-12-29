## Deepseek-Class Agentic Orchestrator

Next.js application that delivers a multi-stage AI agent inspired by Deepseek. The agent plans, executes, and synthesises results across three specialised reasoning passes with OpenAI models.

### Quickstart

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` and provide an ambitious task (strategic plan, technical deep dive, etc.).

### Required Environment Variables

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Used by planner, executor, and synthesis agents. Configure locally in `.env.local` and in Vercel project settings. |

Optional overrides:

| Variable | Default | Description |
| --- | --- | --- |
| `OPENAI_PLANNER_MODEL` | `gpt-4o-mini` | Model for high-level planning. |
| `OPENAI_EXECUTOR_MODEL` | `gpt-4o-mini` | Model for step execution. |
| `OPENAI_SYNTHESIZER_MODEL` | `gpt-4o-mini` | Model for final synthesis. |

### Development Scripts

- `npm run dev` – Start the Next.js app at `localhost:3000`
- `npm run lint` – Check code quality
- `npm run build` – Production build validation

### Deployment

Ready for Vercel. After setting the environment variables above, run:

```bash
npm run build
```

to verify locally, then deploy with:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-a46def8f
```

### Architecture Overview

- **UI** – Tailwind-driven agent console with execution trace visualiser.
- **API Route** – `/api/agent` orchestrates planner → executor → synthesis loops via OpenAI.
- **State Management** – Client-only React (App Router) with persistent conversation history.
