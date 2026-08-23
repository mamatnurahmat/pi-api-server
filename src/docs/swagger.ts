/**
 * Mount Swagger UI di root "/" — http://localhost:8888/ langsung menampilkan API docs.
 */
import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function registerDocsRoutes(router: Router): void {
  const spec = JSON.parse(readFileSync(join(__dirname, "openapi.json"), "utf-8"));

  // Root = Swagger UI
  router.use("/", swaggerUi.serve, swaggerUi.setup(spec, {
    customCss: ".topbar { display: none }",
    swaggerOptions: { persistAuthorization: true },
  }));
}
