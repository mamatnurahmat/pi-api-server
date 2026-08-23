/**
 * Helper format respons & chunk sesuai standar OpenAI Chat Completions.
 */

export function now(): number {
  return Math.floor(Date.now() / 1000);
}

export function completionId(): string {
  return `chatcmpl-${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
}

export interface ChatCompletionMessage {
  role: string;
  content: string;
}

export function buildCompletionResponse(
  id: string,
  model: string,
  text: string,
): object {
  return {
    id,
    object: "chat.completion",
    created: now(),
    model,
    choices: [
      {
        index: 0,
        message: { role: "assistant", content: text },
        finish_reason: "stop",
        logprobs: null,
      },
    ],
    usage: {
      prompt_tokens: 0,
      completion_tokens: 0,
      total_tokens: 0,
    },
  };
}

export function buildStreamChunk(
  id: string,
  model: string,
  delta: object,
  finishReason: string | null = null,
): string {
  return (
    `data: ${JSON.stringify({
      id,
      object: "chat.completion.chunk",
      created: now(),
      model,
      choices: [
        {
          index: 0,
          delta,
          finish_reason: finishReason,
          logprobs: null,
        },
      ],
    })}\n\n`
  );
}

export function buildModelList(models: Array<{ id: string; provider: string; label: string }>): object {
  return {
    object: "list",
    data: models.map((m) => ({
      id: `${m.provider}/${m.id}`,
      object: "model",
      created: 0,
      owned_by: m.provider,
      display_label: m.label,
    })),
  };
}

export function openAiError(status: number, message: string, type = "invalid_request_error"): object {
  return { error: { message, type, code: status } };
}
