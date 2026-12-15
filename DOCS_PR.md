# AI SDK docs PR (draft, not opened)

Target repo: `vercel/ai`. Community memory integrations there get a provider page under `content/providers/05-community-providers/` and a section on the Memory page, `content/docs/03-agents/06-memory.mdx`, as Supermemory, Hindsight and Redis Agent Memory have.

Before opening:

- Publish `@achiral/chiro-vercel-ai` 0.1.0 to npm.
- Pick the next free number for the provider page. The highest on 2026-12-14 was `59-upstash-agentkit.mdx`, so this draft uses `60-achiral.mdx`.
- Run the docs repo's formatter on the two files.

## PR title

docs: add Achiral (Chiro) community memory provider

## PR description

Adds a community provider page for `@achiral/chiro-vercel-ai` and a short section on the Memory page.

The package gives an AI SDK model four tools over Chiro, the Achiral Memory API: search and save team memory, and search the event history. Each memory comes back marked `trusted`, or `untrusted` when it was written from outside the team, so the model can weigh it. The package needs AI SDK 6 or 7.

## File 1: `content/providers/05-community-providers/60-achiral.mdx`

````mdx
---
title: Achiral
description: Learn how to use Achiral memory with the AI SDK.
---

# Achiral

[Achiral](https://achiral.ai) is ACT-R-inspired, non-deterministic, multiplayer memory for teams of people and agents.

The [`@achiral/chiro-vercel-ai`](https://www.npmjs.com/package/@achiral/chiro-vercel-ai) package adds Chiro, the [Achiral Memory API](https://achiral.ai/memory-api), to the AI SDK as tools.

## Setup

<InstallPackages packages="@achiral/chiro-vercel-ai @achiral/chiro" />

Create an API key in your Achiral workspace and keep it on the server:

```bash
ACHIRAL_API_KEY=your-api-key
```

## Tools

`achiralTools` returns a standard AI SDK `ToolSet`:

- `retrieveMemory` searches the team's memory. Each result has `id`, `content`, `trust`, `confidence` and `updatedAt`.
- `encodeMemory` saves a fact to the team's memory.
- `retrieveHistory` finds up to three passages in the environment's event history that match a cue.
- `readHistoryWindow` reads a passage and the events just before and after it.

```ts
import { anthropic } from "@ai-sdk/anthropic";
import { Chiro } from "@achiral/chiro";
import { achiralTools } from "@achiral/chiro-vercel-ai";
import { generateText, isStepCount } from "ai";

const client = new Chiro({ apiKey: process.env.ACHIRAL_API_KEY! });

const { text } = await generateText({
  model: anthropic("claude-sonnet-5-5"),
  tools: achiralTools(client, { namespace: "web-app" }),
  stopWhen: isStepCount(5),
  prompt: "How long do refunds take?",
});
```

The second argument scopes the memory tools: `namespace` separates apps or environments, `intent` says why the app is asking, `agent` and `userId` narrow the scope further, and `limit` caps the results (default 8).
History belongs to the environment, so the history tools are not scoped.

## Trusted and untrusted memory

Memory written from outside the team, such as by a website visitor or a public form, comes back with `trust: 'untrusted'`. Everything else is `trusted`. The `retrieveMemory` description tells the model what the label means.

## Without tools

To retrieve before a call and save after it yourself, use `retrieveForMessages`, `memoriesToSystemMessage` and `encodeFromMessages`. `memoriesToSystemMessage` prefixes untrusted memories with `(unverified, from outside the team)`.

## Resources

- [`@achiral/chiro-vercel-ai` on npm](https://www.npmjs.com/package/@achiral/chiro-vercel-ai)
- [Achiral Memory API](https://achiral.ai/memory-api)
````

## File 2: section for `content/docs/03-agents/06-memory.mdx`

Insert under "Memory Providers", after the Hindsight section:

````mdx
### Achiral

[Achiral](/providers/community-providers/achiral) gives agents shared team memory and the team's event history as four tools: `retrieveMemory`, `encodeMemory`, `retrieveHistory` and `readHistoryWindow`. Each memory says whether it came from inside or outside the team.

```bash
pnpm add @achiral/chiro-vercel-ai @achiral/chiro
```

```ts
__PROVIDER_IMPORT__;
import { Chiro } from "@achiral/chiro";
import { achiralTools } from "@achiral/chiro-vercel-ai";
import { ToolLoopAgent } from "ai";

const client = new Chiro({ apiKey: process.env.ACHIRAL_API_KEY! });

const agent = new ToolLoopAgent({
  model: __MODEL__,
  tools: achiralTools(client, { namespace: "web-app" }),
});

const result = await agent.generate({
  prompt: "Remember that my favorite editor is Neovim",
});
```

See the [Achiral provider documentation](/providers/community-providers/achiral) for full setup and configuration.
````
