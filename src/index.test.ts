import { memoriesToSystemMessage, recallForMessages, rememberFromMessages, withAchiralMemory } from "./index.js";

const assert = {
  equal(actual: unknown, expected: unknown) {
    if (actual !== expected) {
      throw new Error(`Expected ${String(expected)}, received ${String(actual)}`);
    }
  },
  deepEqual(actual: unknown, expected: unknown) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`Expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
    }
  },
};

const calls: unknown[] = [];
const memory = {
  recall(input: unknown) {
    calls.push(["recall", input]);
    return Promise.resolve({ memories: [] });
  },
  remember(input: unknown) {
    calls.push(["remember", input]);
    return Promise.resolve({ id: "mem_1" });
  },
};

await recallForMessages(memory as never, {
  messages: [{ role: "user", content: "How does auth work?" }],
  namespace: "identity",
  intent: "answer support question",
});

assert.deepEqual(calls[0], [
  "recall",
  {
    query: "How does auth work?",
    limit: 8,
    includeContext: true,
    agent: undefined,
    userId: undefined,
    namespace: "identity",
    intent: "answer support question",
  },
]);

await rememberFromMessages(memory as never, {
  messages: [{ role: "assistant", content: "Use short notes." }],
  responseText: "User prefers short notes.",
  namespace: "web-app",
  intent: "write useful outcome",
});

assert.equal((calls[1] as unknown[])[0], "remember");
assert.equal(((calls[1] as unknown[])[1] as { content: string }).content, "User prefers short notes.");

const helpers = withAchiralMemory(memory as never, { namespace: "default" });
await helpers.recallForMessages({ messages: [{ content: "Remember this." }], intent: "test" });

assert.equal((((calls[2] as unknown[])[1]) as { namespace: string }).namespace, "default");

assert.deepEqual(memoriesToSystemMessage([{ id: "1", content: "Use JWT rotation." }]), {
  role: "system",
  content: "Relevant memory:\n- Use JWT rotation.",
});
