# @achiral/chiro-vercel-ai

Vercel AI SDK tools and helpers for Chiro, the [Achiral Memory API](https://achiral.ai/memory-api). Everything here calls the [`@achiral/chiro`](https://www.npmjs.com/package/@achiral/chiro) SDK. This package stores nothing itself.

[Achiral](https://achiral.ai) is ACT-R-inspired, non-deterministic, multiplayer memory for teams of people and agents.

## Install

```bash
npm install @achiral/chiro-vercel-ai @achiral/chiro ai
```

Needs AI SDK 6 or 7.

## Example

```ts
import { anthropic } from "@ai-sdk/anthropic";
import { Chiro } from "@achiral/chiro";
import { achiralTools } from "@achiral/chiro-vercel-ai";
import { generateText, hasToolCall, stepCountIs } from "ai";

const client = new Chiro({ apiKey: process.env.ACHIRAL_API_KEY! });

const { text } = await generateText({
  model: anthropic("claude-sonnet-5-5"),
  system: "Search memory before you answer. After you answer, save anything the team should remember.",
  tools: achiralTools(client, { namespace: "web-app", intent: "answer a support question" }),
  // `text` comes from the last step only, so stop once the memory is saved.
  stopWhen: [hasToolCall("encodeMemory"), stepCountIs(5)],
  prompt: "How long do refunds take?",
});
```

The model calls `retrieveMemory` before it answers and `encodeMemory` after.

Keep API keys on the server. `namespace` separates apps, services or environments. `intent` says why the app is asking. `agent` and `userId` scope the calls the same way they do in `@achiral/chiro`.

## Tools

`achiralTools(client, options)` returns four tools for `generateText`, `streamText` or an agent:

| Tool                | Calls                     | Returns                                                                                 |
| :------------------ | :------------------------ | :-------------------------------------------------------------------------------------- |
| `retrieveMemory`    | `client.retrieve`         | Up to `limit` memories (default 8): `id`, `content`, `trust`, `confidence`, `updatedAt` |
| `encodeMemory`      | `client.encode`           | Chiro's response. The source is `vercel-ai-sdk`.                                        |
| `retrieveHistory`   | `client.history.retrieve` | Up to three passages that match a cue                                                   |
| `readHistoryWindow` | `client.history.window`   | A passage and the events just before and after it                                       |

The memory tools use the scope you pass. History belongs to the environment, so the history tools take no scope. They answer only when the environment's owner has left history retrieval on, which is the default. Each tool passes the AI SDK's abort signal to the request.

`trust` is `"untrusted"` for memory written from outside the team, such as a website visitor or a public form, through an untrusted key or a write labelled untrusted. Everything else is `"trusted"`. The tool description tells the model what the label means.

## Helpers

To retrieve before a call and save after it without tools:

```ts
import { encodeFromMessages, memoriesToSystemMessage, retrieveForMessages } from "@achiral/chiro-vercel-ai";

const retrieval = await retrieveForMessages(client, { messages, namespace: "web-app" });
const system = memoriesToSystemMessage(retrieval.memories ?? []);

await encodeFromMessages(client, {
  messages,
  responseText: "User prefers concise release notes.",
  namespace: "web-app",
});
```

`retrieveForMessages` searches with the text of the last six messages. `memoriesToSystemMessage` lists the memories in one system message and prefixes untrusted ones with `(unverified, from outside the team)`, the label Chiro uses in its own context. `recallForMessages()` and `rememberFromMessages()` are aliases, and `withAchiralMemory(client, scope)` binds a default scope to all four helpers.

## Related

- [`@achiral/chiro`](https://www.npmjs.com/package/@achiral/chiro): the TypeScript SDK for the Memory API
- [`@achiral/chiro-langchain`](https://www.npmjs.com/package/@achiral/chiro-langchain): LangChain retrievers
- [`@achiral/chiro-llamaindex`](https://www.npmjs.com/package/@achiral/chiro-llamaindex): LlamaIndex.TS retrievers
- [Memory API](https://achiral.ai/memory-api) and [achiral.ai](https://achiral.ai)
