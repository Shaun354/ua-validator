import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { validateEmail } from "./core/index.js";

/**
 * Minimal HTTP API, deliberately built on node:http only (no Express) so
 * the Docker image has zero extra runtime dependencies beyond Node itself.
 *
 *   GET  /health
 *   GET  /validate?email=...
 *   POST /validate          body: {"email": "..."}  (Content-Type: application/json)
 *
 * Adjust the route/payload shape here once you've seen what the live test
 * harness actually expects on the day — that's the one piece nobody can
 * pre-build blind.
 */

const PORT = Number(process.env.PORT) || 3000;

function send(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(payload, "utf8"),
  });
  res.end(payload);
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

    if (req.method === "GET" && url.pathname === "/health") {
      return send(res, 200, { status: "ok" });
    }

    if (req.method === "GET" && url.pathname === "/validate") {
      const email = url.searchParams.get("email");
      if (email === null) {
        return send(res, 400, { error: "missing 'email' query parameter" });
      }
      return send(res, 200, validateEmail(email));
    }

    if (req.method === "POST" && url.pathname === "/validate") {
      const raw = await readBody(req);
      let parsed: unknown;
      try {
        parsed = raw.length > 0 ? JSON.parse(raw) : {};
      } catch {
        return send(res, 400, { error: "request body is not valid JSON" });
      }
      const email = (parsed as { email?: unknown })?.email;
      if (typeof email !== "string") {
        return send(res, 400, { error: "body must be {\"email\": string}" });
      }
      return send(res, 200, validateEmail(email));
    }

    return send(res, 404, { error: "not found" });
  } catch (err) {
    return send(res, 500, { error: "internal error", detail: String(err) });
  }
});

server.listen(PORT, () => {
  console.log(`UA email validator API listening on port ${PORT}`);
});
