# BriefReady
Paste a vague project request and get a reviewable brief. No quote, no confirmation.

## Run
    npm install
    cp .env.example .env.local   # add your Groq key
    npm run dev                  # npm test runs the tests

## Architecture
Browser -> /api/analyze -> Groq (openai/gpt-oss-120b, JSON schema) -> Zod -> quote verifier (lib/core.ts) -> editable review.
Missing items and question order come from fixed rules. If Groq fails, a rules-only review is shown.

## Privacy and limits
No accounts or database; drafts stay in the browser. Request text goes to Groq. English only.
A real quote can still be misread, so review every point. The rate limit is per server instance.

## Tools
Next.js, TypeScript, Zod, Vitest, Groq, Vercel. Built with AI assistance (Claude).

## Contribution
Solo project: [your name].
