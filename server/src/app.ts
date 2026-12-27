import express from "express";
import path from "node:path";
import fs from "node:fs";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth";
import { registerApiRoutes } from "./routes/api";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  // Better Auth handler must be mounted BEFORE express.json()
  app.all("/api/auth/*splat", toNodeHandler(auth));
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  registerApiRoutes(app);

  const clientDist = path.resolve(import.meta.dirname, "../../client/dist");
  const indexHtml = path.join(clientDist, "index.html");

  if (fs.existsSync(indexHtml)) {
    app.use(express.static(clientDist));
    app.get("/{*splat}", (req, res, next) => {
      if (req.path.startsWith("/api")) return next();
      res.sendFile(indexHtml);
    });
  }

  return app;
}
