import express from "express";
import path from "node:path";
import fs from "node:fs";

export function createApp() {
  const app = express();

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  const clientDist = path.resolve(import.meta.dirname, "../../client/dist");
  const indexHtml = path.join(clientDist, "index.html");

  if (fs.existsSync(indexHtml)) {
    app.use(express.static(clientDist));
    app.get("/{*splat}", (req, res, next) => {
      if (req.path.startsWith("/api")) return next();
      res.sendFile(indexHtml);
    });
  }

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: { code: "not_found", message: "Route not found" } });
  });

  return app;
}
