/**
 * Handler endpoint OpenAI-compatible.
 */
import type { Request, Response, Router } from "express";
import { listAvailableModels, runChat, type ChatMessage } from "../agent/session-pool.js";
import {
  buildCompletionResponse,
  buildModelList,
  buildStreamChunk,
  completionId,
  openAiError,
} from "./format.js";

export function registerOpenAiRoutes(router: Router): void {
  router.get("/models", async (_req: Request, res: Response) => {
    try {
      const models = await listAvailableModels();
      res.json(buildModelList(models));
    } catch (err) {
      res.status(500).json(openAiError(500, String(err), "internal_error"));
    }
  });

  router.post("/chat/completions", async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const messages: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length === 0 || !messages.some((m) => m.role === "user")) {
      res
        .status(400)
        .json(openAiError(400, "'messages' wajib berisi minimal satu pesan dengan role 'user'."));
      return;
    }

    const id = completionId();
    const stream = body.stream === true;

    try {
      if (!stream) {
        const { text, modelId } = await runChat(messages);
        res.json(buildCompletionResponse(id, `pi/${modelId}`, text));
        return;
      }

      // --- SSE streaming ---
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();

      const modelRef = { id: "pi" };
      await runChat(
        messages,
        (delta) => res.write(buildStreamChunk(id, modelRef.id, { content: delta })),
        undefined,
      ).then((r) => {
        modelRef.id = `pi/${r.modelId}`;
      });

      // Re-write model name is not possible for earlier chunks; send final chunk with stop
      res.write(buildStreamChunk(id, modelRef.id, {}, "stop"));
      res.write("data: [DONE]\n\n");
      res.end();
    } catch (err) {
      if (stream && res.headersSent) {
        res.write(buildStreamChunk(id, "pi", { content: `\n[error] ${String(err)}` }, "stop"));
        res.write("data: [DONE]\n\n");
        res.end();
      } else {
        res.status(500).json(openAiError(500, String(err), "internal_error"));
      }
    }
  });
}
