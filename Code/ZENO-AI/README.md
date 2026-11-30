# ZENO AI

A free-first, browser-based AI workspace that brings together three modules:

- **AI Chat** — conversation with an on-device open model.
- **AI Agent** — task planning and user-approved browser-side tools.
- **Model Lab** — dataset preparation, small-model experiments, evaluation, and a path toward fine-tuning a compact language model.

## Principles

- No paid AI APIs.
- No secret API keys required for core inference.
- Prefer open-source models and browser-side inference.
- Keep user data local unless the user explicitly chooses otherwise.
- Never run destructive or external actions without confirmation.

## Stack

- Next.js and React
- TypeScript
- Transformers.js for browser inference (planned integration)
- WebGPU where supported, with a slower fallback where practical
- GitHub for source control
- Vercel Hobby for deployment within its free limits

## Important limits

A free deployment does not mean unlimited compute or bandwidth. Browser inference uses the visitor's own device and may download large model files. Training a large language model from scratch is not realistic on a zero-cost setup. Model Lab therefore starts with small educational models and can later explore fine-tuning compact open models.

## Development stages

1. Dashboard and module navigation.
2. Connect a compact browser inference model to AI Chat.
3. Add a safe task planner and a small set of user-approved tools to AI Agent.
4. Implement a small trainable model and evaluation workflow in Model Lab.
5. Explore compact language-model fine-tuning using local hardware.
6. Deploy to Vercel and verify the Hobby limits.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deployment

Import the repository into Vercel and set the project root directory to `Code/ZENO-AI`. Use the Next.js preset. No AI API environment variables are required for the free-first architecture.
