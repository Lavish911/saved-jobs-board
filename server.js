// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { createSavedStore } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);
const publicFiles = new Map([
  ["/", ["index.html", "text/html"]],
  ["/app.js", ["app.js", "text/javascript"]],
  ["/style.css", ["style.css", "text/css"]],
]);

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readSaveRequest(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) return { status: 413, error: "Request body exceeds 4 KB" };
    chunks.push(chunk);
  }

  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return { status: 400, error: "Expected a JSON request body" };
  }
  if (typeof body?.jobId !== "string" || !body.jobId.trim()) {
    return { status: 400, error: "jobId must be a non-empty string" };
  }
  return { jobId: body.jobId };
}

export function createApp({ savedFile } = {}) {
  const saved = createSavedStore(savedFile);

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const path = url.pathname;
      if (req.method === "GET" && path === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }

      if (req.method === "GET" && path === "/api/saved") {
        const [jobs, ids] = await Promise.all([loadJobs(), saved.readIds()]);
        // IDs are stored in insertion order. Show the latest addition first.
        const savedJobs = [...ids].reverse().map((id) => findJob(jobs, id)).filter(Boolean);
        return sendJson(res, 200, savedJobs);
      }

      if (req.method === "POST" && path === "/api/saved") {
        const request = await readSaveRequest(req);
        if (request.error) return sendJson(res, request.status, { error: request.error });

        const job = findJob(await loadJobs(), request.jobId);
        if (!job) return sendJson(res, 404, { error: "Job not found" });
        const added = await saved.setSaved(job.id, true);
        return sendJson(res, added ? 201 : 200, job);
      }

      const match = path.match(/^\/api\/saved\/([^/]+)$/);
      if (req.method === "DELETE" && match) {
        let jobId;
        try {
          jobId = decodeURIComponent(match[1]);
        } catch {
          return sendJson(res, 400, { error: "Invalid job ID encoding" });
        }
        if (!findJob(await loadJobs(), jobId)) {
          return sendJson(res, 404, { error: "Job not found" });
        }
        await saved.setSaved(jobId, false);
        res.writeHead(204);
        return res.end();
      }

      if (req.method === "GET" && publicFiles.has(path)) {
        const [file, type] = publicFiles.get(path);
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
