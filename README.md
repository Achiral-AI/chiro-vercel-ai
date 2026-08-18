# @achiral/chiro-vercel-ai

Thin Vercel AI SDK helpers for the [Achiral Memory API](https://achiral.ai/memory-api).

This package is not a separate memory layer. It calls the canonical [`@achiral/chiro`](https://www.npmjs.com/package/@achiral/chiro) SDK underneath.

## Status

Prepared for implementation. Publish only after adapter demand is clear and the examples prove that this removes real boilerplate for Vercel AI SDK apps.

The scaffold does not import the Vercel AI SDK yet. Add a peer dependency only when the adapter needs framework-native types or middleware.

## Install

```bash
npm install @achiral/chiro @achiral/chiro-vercel-ai
```

## Example

```ts
import { Chiro } from "@achiral/chiro";
import { recallForMessages, rememberFromMessages } from "@achiral/chiro-vercel-ai";

const memory = new Chiro({
  apiKey: process.env.ACHIRAL_API_KEY!,
  baseURL: process.env.ACHIRAL_BASE_URL!,
});

const recalled = await recallForMessages(memory, {
  messages,
  namespace: "web-app",
  intent: "answer user question",
});

await rememberFromMessages(memory, {
  messages,
  responseText: "User prefers concise release notes.",
  namespace: "web-app",
  intent: "write useful outcome",
});
```

Keep API keys server-side. Use `namespace` to separate apps, services, or environments. Use `intent` to describe why the memory call is happening.
