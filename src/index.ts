/**
 * Pi Agent API Server — OpenAI-compatible + Swagger UI di root, port 8888.
 */
import "dotenv/config";
import express from "express";
import { registerOpenAiRoutes } from "./openai/handler.js";
import { registerDocsRoutes } from "./docs/swagger.js";
import { apiKeyAuth } from "./middleware/auth.js";

const PORT = Number(process.env.PORT || 8888);
const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "5mb" }));

// Health check (tanpa auth)
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "pi-api-server", uptime: process.uptime() });
});

// API (dengan auth opsional) — hanya di prefix /v1
const api = express.Router();
api.use(apiKeyAuth);
registerOpenAiRoutes(api);
app.use("/v1", api);

// Swagger UI di root — ditaruh terakhir agar tidak menimpa /health & /v1/*
registerDocsRoutes(app);

app.listen(PORT, () => {
  console.log(`[pi-api-server] listening on http://localhost:${PORT}`);
  console.log(`[pi-api-server] Swagger UI  : http://localhost:${PORT}/`);
  console.log(`[pi-api-server] Chat API    : http://localhost:${PORT}/v1/chat/completions`);
  console.log(`[pi-api-server] Auth        : ${process.env.PI_API_KEY ? "enabled (PI_API_KEY)" : "disabled (localhost mode)"}`);
});
