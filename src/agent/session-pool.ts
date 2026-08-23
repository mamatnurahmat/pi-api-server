/**
 * Agent bridge — wrap pi SDK AgentSession untuk dipakai oleh HTTP handler.
 * Setiap request membuat session in-memory baru (stateless), lalu dispose.
 */
import { createAgentSession, SessionManager, ModelRuntime } from "@earendil-works/pi-coding-agent";

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
}

export interface RunResult {
  text: string;
  modelId: string;
}

const modelRuntime = await ModelRuntime.create(); // pakai ~/.pi/agent/auth.json existing

export async function listAvailableModels(): Promise<
  Array<{ id: string; provider: string; label: string }>
> {
  const available = await modelRuntime.getAvailable();
  return available.map((m) => ({
    id: m.id,
    provider: m.provider,
    label: m.name,
  }));
}

export function resolveModel(provider: string, id: string) {
  return modelRuntime.getModel(provider, id);
}

/**
 * Jalankan satu turn chat: kumpulkan full text + emit delta (untuk SSE).
 * System message (bila ada) digabung sebagai prefix instruksi.
 */
export async function runChat(
  messages: ChatMessage[],
  onDelta?: (text: string) => void,
  onThinking?: (text: string) => void,
): Promise<RunResult> {
  const cwd = process.env.PI_WORKDIR || process.cwd();
  const tools = (process.env.PI_TOOLS || "read,bash,edit,write")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const systemMsgs = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const userMsg = [...messages].reverse().find((m) => m.role === "user");

  const { session } = await createAgentSession({
    cwd,
    modelRuntime,
    tools,
    sessionManager: SessionManager.inMemory(),
  });

  try {
    let out = "";
    session.subscribe((ev) => {
      if (ev.type === "message_update") {
        const ame = ev.assistantMessageEvent as { type: string; delta?: string };
        if (ame.type === "text_delta" && ame.delta) {
          out += ame.delta;
          onDelta?.(ame.delta);
        } else if (ame.type === "thinking_delta" && ame.delta) {
          onThinking?.(ame.delta);
        }
      }
    });

    const promptText = [systemMsgs, userMsg?.content ?? ""].filter(Boolean).join("\n\n---\n\n");
    if (!promptText.trim()) throw new Error("Tidak ada pesan user pada request");

    await session.prompt(promptText);

    return {
      text: out || session.agent.state.streamingMessage
        ? out
        : extractLastAssistantText(session),
      modelId: session.model?.id ?? "pi",
    };
  } finally {
    session.dispose();
  }
}

function extractLastAssistantText(session: { messages: Array<{ role: string; content?: unknown }> }): string {
  for (let i = session.messages.length - 1; i >= 0; i--) {
    const m = session.messages[i];
    if (m.role === "assistant") {
      const c = m.content;
      if (typeof c === "string") return c;
      if (Array.isArray(c)) {
        return c
          .map((b: { type?: string; text?: string }) => (b.type === "text" ? b.text : ""))
          .join("");
      }
    }
  }
  return "";
}
