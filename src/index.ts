import type {
  Chiro,
  EncodeResponse,
  HistoryMatch,
  HistoryRetrieveInput,
  HistoryWindow,
  HistoryWindowInput,
  MemoryRecord,
  RecallResponse,
  RetrieveResponse,
} from "@achiral/chiro";
import { jsonSchema, tool, type Tool } from "ai";

export type AiMessage = {
  role?: string;
  content?: unknown;
};

export type MemoryScope = {
  agent?: string;
  userId?: string;
  namespace?: string;
  intent?: string;
};

export type RetrieveForMessagesInput = MemoryScope & {
  messages: AiMessage[];
  limit?: number;
  includeContext?: boolean;
};

export type RecallForMessagesInput = RetrieveForMessagesInput;

export type EncodeFromMessagesInput = MemoryScope & {
  messages: AiMessage[];
  responseText: string;
  source?: string;
  memoryKind?: string;
  metadata?: Record<string, unknown>;
};

export type RememberFromMessagesInput = EncodeFromMessagesInput;

export type AchiralMemoryHelpers = {
  retrieveForMessages(input: RetrieveForMessagesInput): Promise<RetrieveResponse>;
  recallForMessages(input: RecallForMessagesInput): Promise<RecallResponse>;
  encodeFromMessages(input: EncodeFromMessagesInput): Promise<EncodeResponse>;
  rememberFromMessages(input: RememberFromMessagesInput): Promise<EncodeResponse>;
};

export function withAchiralMemory(memory: Chiro, defaults: MemoryScope = {}): AchiralMemoryHelpers {
  return {
    retrieveForMessages: (input) => retrieveForMessages(memory, { ...defaults, ...input }),
    recallForMessages: (input) => recallForMessages(memory, { ...defaults, ...input }),
    encodeFromMessages: (input) => encodeFromMessages(memory, { ...defaults, ...input }),
    rememberFromMessages: (input) => rememberFromMessages(memory, { ...defaults, ...input }),
  };
}

export function retrieveForMessages(memory: Chiro, input: RetrieveForMessagesInput): Promise<RetrieveResponse> {
  return memory.retrieve({
    query: messagesToQuery(input.messages),
    limit: input.limit ?? 8,
    includeContext: input.includeContext ?? true,
    agent: input.agent,
    userId: input.userId,
    namespace: input.namespace,
    intent: input.intent,
  });
}

export function recallForMessages(memory: Chiro, input: RecallForMessagesInput): Promise<RecallResponse> {
  return retrieveForMessages(memory, input);
}

export function encodeFromMessages(memory: Chiro, input: EncodeFromMessagesInput): Promise<EncodeResponse> {
  return memory.encode({
    content: input.responseText,
    source: input.source ?? "vercel-ai-sdk",
    memoryKind: input.memoryKind ?? "conversation_outcome",
    agent: input.agent,
    userId: input.userId,
    namespace: input.namespace,
    intent: input.intent,
    metadata: {
      messageCount: input.messages.length,
      ...input.metadata,
    },
  });
}

export function rememberFromMessages(memory: Chiro, input: RememberFromMessagesInput): Promise<EncodeResponse> {
  return encodeFromMessages(memory, input);
}

// The label Chiro puts on memory from outside the team in its own context block.
const UNTRUSTED_LABEL = "(unverified, from outside the team)";

export function memoriesToSystemMessage(memories: MemoryRecord[]): AiMessage | undefined {
  const lines = memories
    .filter((memory) => Boolean((memory.content ?? memory.text)?.trim()))
    .map((memory) => {
      const content = (memory.content ?? memory.text) as string;
      return memory.trust === "untrusted" ? `${UNTRUSTED_LABEL} ${content}` : content;
    });

  if (lines.length === 0) return undefined;

  return {
    role: "system",
    content: ["Relevant memory:", ...lines.map((line) => `- ${line}`)].join("\n"),
  };
}

export type AchiralToolsOptions = MemoryScope & {
  limit?: number;
};

/** Chiro labels memory written from outside the team as `untrusted`. */
export type MemoryTrust = "trusted" | "untrusted";

export type ToolMemory = {
  id: string;
  content: string;
  trust: MemoryTrust | undefined;
  confidence: number | undefined;
  updatedAt: string | undefined;
};

export type AchiralTools = {
  retrieveMemory: Tool<{ query: string }, { memories: ToolMemory[] }>;
  encodeMemory: Tool<{ content: string }, EncodeResponse>;
  retrieveHistory: Tool<HistoryRetrieveInput, { matches: HistoryMatch[] }>;
  readHistoryWindow: Tool<HistoryWindowInput, HistoryWindow>;
};

/** AI SDK tools that let a model search and save Chiro memory and search history. */
export function achiralTools(client: Chiro, options: AchiralToolsOptions = {}): AchiralTools {
  const scope = {
    agent: options.agent,
    userId: options.userId,
    namespace: options.namespace,
    intent: options.intent,
  };

  return {
    retrieveMemory: tool({
      description:
        "Search the team's memory in Chiro. Each memory is marked trusted, or untrusted when it came from outside the team.",
      inputSchema: jsonSchema<{ query: string }>({
        type: "object",
        properties: { query: { type: "string", description: "What to look for." } },
        required: ["query"],
        additionalProperties: false,
      }),
      execute: async ({ query }, { abortSignal }) => {
        const response = await client.retrieve({ query, limit: options.limit ?? 8, ...scope }, { signal: abortSignal });
        return { memories: (response.memories ?? response.data ?? []).map(toToolMemory) };
      },
    }),
    encodeMemory: tool({
      description: "Save a fact to the team's memory in Chiro.",
      inputSchema: jsonSchema<{ content: string }>({
        type: "object",
        properties: { content: { type: "string", description: "The fact to remember, in one or two sentences." } },
        required: ["content"],
        additionalProperties: false,
      }),
      execute: ({ content }, { abortSignal }) =>
        client.encode({ content, source: "vercel-ai-sdk", ...scope }, { signal: abortSignal }),
    }),
    retrieveHistory: tool({
      description:
        "Find up to three passages in the environment's event history that best match a cue. Exclude refs you already have to see others.",
      inputSchema: jsonSchema<HistoryRetrieveInput>({
        type: "object",
        properties: {
          cue: { type: "string", description: "Words the passage should match." },
          not: { type: "string", description: "Words the passage should not match." },
          after: { type: "string", description: "Only passages after this ISO 8601 time." },
          before: { type: "string", description: "Only passages before this ISO 8601 time." },
          exclude: { type: "array", items: { type: "string" }, description: "Refs to leave out." },
          limit: { type: "integer", minimum: 1, maximum: 3 },
        },
        required: ["cue"],
        additionalProperties: false,
      }),
      execute: (input, { abortSignal }) => client.history.retrieve(input, { signal: abortSignal }),
    }),
    readHistoryWindow: tool({
      description: "Read a history passage by ref, with the events just before and after it from the same source.",
      inputSchema: jsonSchema<HistoryWindowInput>({
        type: "object",
        properties: {
          ref: { type: "string", description: "A ref from retrieveHistory." },
          offset: { type: "integer", minimum: 0, description: "Where to continue a long passage." },
          before: { type: "integer", minimum: 0, description: "Events to read before the passage." },
          after: { type: "integer", minimum: 0, description: "Events to read after the passage." },
        },
        required: ["ref"],
        additionalProperties: false,
      }),
      execute: (input, { abortSignal }) => client.history.window(input, { signal: abortSignal }),
    }),
  };
}

function toToolMemory(memory: MemoryRecord): ToolMemory {
  return {
    id: memory.id,
    content: memory.content ?? memory.text ?? "",
    trust: memory.trust === "trusted" || memory.trust === "untrusted" ? memory.trust : undefined,
    confidence: memory.confidence,
    updatedAt: memory.updatedAt,
  };
}

function messagesToQuery(messages: AiMessage[]): string {
  const text = messages
    .slice(-6)
    .map((message) => contentToText(message.content))
    .filter(Boolean)
    .join("\n");

  return text || "Retrieve relevant memory for the next response.";
}

function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          return String((part as { text?: unknown }).text ?? "");
        }
        return "";
      })
      .filter(Boolean)
      .join(" ");
  }
  return "";
}
