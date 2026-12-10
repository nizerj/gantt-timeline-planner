import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { scheduleForwardPass } from "./scheduler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const FIXTURES_DIR = path.join(ROOT_DIR, "fixtures");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function listFixtureFiles(fixturesDir = FIXTURES_DIR) {
  if (!fs.existsSync(fixturesDir)) return [];
  return fs
    .readdirSync(fixturesDir)
    .filter((f) => f.endsWith(".json"))
    .sort();
}

export function createAppServer({ fixturesDir = FIXTURES_DIR, publicDir = PUBLIC_DIR } = {}) {
  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = reqUrl.pathname;

    if (req.method === "GET" && pathname === "/api/fixtures") {
      const files = listFixtureFiles(fixturesDir);
      sendJson(res, 200, { fixtures: files });
      return;
    }

    if (req.method === "GET" && pathname === "/api/schedule") {
      const fixtureName = reqUrl.searchParams.get("fixture") || "software_release.json";
      const safeName = path.basename(fixtureName);
      const target = path.join(fixturesDir, safeName);
      if (!fs.existsSync(target)) {
        sendJson(res, 404, { error: `Fixture '${safeName}' not found.` });
        return;
      }
      try {
        const project = JSON.parse(fs.readFileSync(target, "utf-8"));
        const scheduled = scheduleForwardPass(project);
        sendJson(res, 200, { fixture: safeName, raw: project, schedule: scheduled });
      } catch (err) {
        sendJson(res, 400, { error: err.message, details: err.details || err.cyclePath || null });
      }
      return;
    }

    if (req.method === "POST" && pathname === "/api/schedule") {
      const chunks = [];
      req.on("data", (chunk) => chunks.push(chunk));
      req.on("end", () => {
        try {
          const project = JSON.parse(Buffer.concat(chunks).toString("utf-8"));
          const scheduled = scheduleForwardPass(project);
          sendJson(res, 200, { schedule: scheduled });
        } catch (err) {
          sendJson(res, 400, { error: err.message, details: err.details || err.cyclePath || null });
        }
      });
      return;
    }

    if (req.method === "GET") {
      const relPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      const filePath = path.resolve(publicDir, relPath);
      if (!filePath.startsWith(path.resolve(publicDir)) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath);
      const content = fs.readFileSync(filePath);
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
        "Content-Length": content.length,
      });
      res.end(content);
      return;
    }

    res.writeHead(405);
    res.end("Method not allowed");
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const portIdx = process.argv.indexOf("--port");
  const port = portIdx !== -1 ? Number(process.argv[portIdx + 1]) : 8001;
  const host = "127.0.0.1";
  const server = createAppServer();
  server.listen(port, host, () => {
    console.log(`Gantt Timeline Planner listening on http://${host}:${port}`);
  });
}
