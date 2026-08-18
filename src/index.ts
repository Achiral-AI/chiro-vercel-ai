import type { Chiro, MemoryRecord, RecallResponse, RememberResponse } from "@achiral/chiro";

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

export type RecallForMessagesInput = MemoryScope & {
  messages: AiMessage[];
  limit?: number;
  includeContext?: boolean;
};

export type RememberFromMessagesInput = MemoryScope & {
  messages: AiMessage[];
  responseText: string;
  source?: string;
  memoryKind?: string;
  metadata?: Record<string, unknown>;
};

export type AchiralMemoryHelpers = {
  recallForMessages(input: RecallForMessagesInput): Promise<RecallResponse>;
  rememberFromMessages(input: RememberFromMessagesInput): Promise<RememberResponse>;
};

export function withAchiralMemory(memory: Chiro, defaults: MemoryScope = {}): AchiralMemoryHelpers {
  return {
    recallForMessages: (input) => recallForMessages(memory, { ...defaults, ...input }),
    rememberFromMessages: (input) => rememberFromMessages(memory, { ...defaults, ...input }),
  };
}

export function recallForMessages(memory: Chiro, input: RecallForMessagesInput): Promise<RecallResponse> {
  return memory.recall({
    query: messagesToQuery(input.messages),
    limit: input.limit ?? 8,
    includeContext: input.includeContext ?? true,
    agent: input.agent,
    userId: input.userId,
    namespace: input.namespace,
    intent: input.intent,
  });
}

export function rememberFromMessages(
  memory: Chiro,
  input: RememberFromMessagesInput,
): Promise<RememberResponse> {
  return memory.remember({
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

export function memoriesToSystemMessage(memories: MemoryRecord[]): AiMessage | undefined {
  const lines = memories
    .map((memory) => memory.content ?? memory.text)
    .filter((content): content is string => Boolean(content?.trim()));

  if (lines.length === 0) return undefined;

  return {
    role: "system",
    content: ["Relevant memory:", ...lines.map((line) => `- ${line}`)].join("\n"),
  };
}

function messagesToQuery(messages: AiMessage[]): string {
  const text = messages
    .slice(-6)
    .map((message) => contentToText(message.content))
    .filter(Boolean)
    .join("\n");

  return text || "Recall relevant memory for the next response.";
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
