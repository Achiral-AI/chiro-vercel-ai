import {
  encodeFromMessages,
  memoriesToSystemMessage,
  recallForMessages,
  rememberFromMessages,
  retrieveForMessages,
  withAchiralMemory,
} from "./index.js";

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
  retrieve(input: unknown) {
    calls.push(["retrieve", input]);
    return Promise.resolve({ memories: [] });
  },
  encode(input: unknown) {
    calls.push(["encode", input]);
    return Promise.resolve({ id: "mem_1" });
  },
};

await retrieveForMessages(memory as never, {
  messages: [{ role: "user", content: "How does auth work?" }],
  namespace: "identity",
  intent: "answer support question",
});

assert.deepEqual(calls[0], [
  "retrieve",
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

await recallForMessages(memory as never, {
  messages: [{ role: "user", content: "Alias route." }],
});

assert.equal((calls[1] as unknown[])[0], "retrieve");

await encodeFromMessages(memory as never, {
  messages: [{ role: "assistant", content: "Use short notes." }],
  responseText: "User prefers short notes.",
  namespace: "web-app",
  intent: "write useful outcome",
});

assert.equal((calls[2] as unknown[])[0], "encode");
assert.equal(((calls[2] as unknown[])[1] as { content: string }).content, "User prefers short notes.");

await rememberFromMessages(memory as never, {
  messages: [{ role: "assistant", content: "Use short notes." }],
  responseText: "Alias keeps working.",
});

assert.equal((calls[3] as unknown[])[0], "encode");

const helpers = withAchiralMemory(memory as never, { namespace: "default" });
await helpers.retrieveForMessages({ messages: [{ content: "Remember this." }], intent: "test" });

assert.equal((((calls[4] as unknown[])[1]) as { namespace: string }).namespace, "default");

assert.deepEqual(memoriesToSystemMessage([{ id: "1", content: "Use JWT rotation." }]), {
  role: "system",
  content: "Relevant memory:\n- Use JWT rotation.",
});
