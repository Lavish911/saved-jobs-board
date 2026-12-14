import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createApp } from "../server.js";
import { createSavedStore } from "../lib/saved.js";

async function tempFile(t) {
  const dir = await mkdtemp(join(tmpdir(), "job-board-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return join(dir, "saved.json");
}

// Each test gets a real HTTP server on a free port and its own saved list.
async function startBoard(t, file) {
  const savedFile = file ?? (await tempFile(t));
  const server = createApp({ savedFile });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const close = () => new Promise((resolve) => server.close(resolve));
  t.after(() => server.listening && close());

  async function request(path, options) {
    const res = await fetch(base + path, options);
    const body = res.status === 204 ? null : await res.json();
    return { status: res.status, body };
  }
  const post = (body) => request("/saved", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
  return {
    close,
    request,
    post,
    save: (jobId) => post(JSON.stringify({ jobId })),
    list: () => request("/saved"),
    remove: (id) => request(`/saved/${id}`, { method: "DELETE" }),
  };
}

test("starts empty and returns the listed job only once after two saves", async (t) => {
  const board = await startBoard(t);
  assert.deepEqual(await board.list(), { status: 200, body: [] });
  const { body: [job] } = await board.request("/jobs?q=kite");
  assert.equal(job.id, "j2");
  assert.deepEqual(await board.save(job.id), { status: 201, body: job });
  assert.deepEqual(await board.save(job.id), { status: 200, body: job });
  assert.deepEqual(await board.list(), { status: 200, body: [job] });
});

test("removing a saved job twice leaves other saves and search results intact", async (t) => {
  const board = await startBoard(t);
  await board.save("j1");
  const { body: other } = await board.save("j4");
  assert.equal((await board.remove("j1")).status, 204);
  assert.equal((await board.remove("j1")).status, 204);
  assert.deepEqual((await board.list()).body, [other]);
  const { body: results } = await board.request("/jobs?q=REMOTE");
  assert.deepEqual(results.map((job) => job.id), ["j1", "j3", "j6", "j8"]);
});

test("saving A, B, then A again keeps B first until A is removed and re-added", async (t) => {
  const board = await startBoard(t);
  const { body: a } = await board.save("j1");
  const { body: b } = await board.save("j2");
  assert.deepEqual((await board.list()).body, [b, a]);

  assert.equal((await board.save(a.id)).status, 200);
  assert.deepEqual((await board.list()).body, [b, a]);

  await board.remove(a.id);
  assert.equal((await board.save(a.id)).status, 201);
  assert.deepEqual((await board.list()).body, [a, b]);
});

test("restoring the last removed job saves one copy across a restart", async (t) => {
  const file = await tempFile(t);
  const board = await startBoard(t, file);
  const { body: job } = await board.save("j2");
  await board.remove(job.id);
  assert.deepEqual((await board.list()).body, []);

  await board.save(job.id);
  await board.close();
  const reopened = await startBoard(t, file);
  assert.deepEqual((await reopened.list()).body, [job]);
});

test("newest-first order and removals survive server restarts", async (t) => {
  const file = await tempFile(t);
  const first = await startBoard(t, file);
  const { body: a } = await first.save("j6");
  const { body: b } = await first.save("j2");
  await first.save(a.id);
  await first.close();

  const second = await startBoard(t, file);
  assert.deepEqual((await second.list()).body, [b, a]);
  await second.remove(a.id);
  await second.close();

  const third = await startBoard(t, file);
  assert.deepEqual((await third.list()).body, [b]);
});

test("unknown jobs return clear errors without changing the list", async (t) => {
  const board = await startBoard(t);
  const { body: job } = await board.save("j3");
  const missing = { status: 404, body: { error: "Job not found" } };
  assert.deepEqual(await board.save("missing"), missing);
  assert.deepEqual(await board.remove("missing"), missing);
  assert.deepEqual((await board.list()).body, [job]);
});

test("rejects malformed input and still accepts the next valid request", async (t) => {
  const board = await startBoard(t);
  for (const body of ["", "{", "null", "{}", '{"jobId":42}', '{"jobId":"  "}']) {
    const result = await board.post(body);
    assert.equal(result.status, 400, body);
    assert.match(result.body.error, /JSON|jobId/);
  }
  assert.equal((await board.remove("%zz")).status, 400);
  assert.equal((await board.save("x".repeat(5000))).status, 413);
  assert.deepEqual((await board.list()).body, []);
  assert.equal((await board.save("j1")).status, 201);
});

test("concurrent saves keep every distinct job exactly once", async (t) => {
  const board = await startBoard(t);
  const responses = await Promise.all(["j1", "j2", "j1", "j3", "j2"].map(board.save));
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 200, 201, 201, 201]);
  const { body } = await board.list();
  assert.deepEqual(body.map((job) => job.id).sort(), ["j1", "j2", "j3"]);
});

test("only IDs are stored and job details come from the catalogue", async (t) => {
  const file = await tempFile(t);
  const board = await startBoard(t, file);
  await board.post(JSON.stringify({ jobId: "j1", title: "Ignore this title" }));
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), ["j1"]);

  // If a listing disappears, the remaining saved jobs are still usable.
  await writeFile(file, JSON.stringify(["expired", "j1"]));
  const { body: jobs } = await board.list();
  assert.deepEqual(jobs.map((job) => job.title), ["Data Analyst Intern"]);
});

test("a damaged file is preserved and a failed update does not block later saves", async (t) => {
  const file = await tempFile(t);
  const store = createSavedStore(file);
  await writeFile(file, "broken");
  await assert.rejects(store.setSaved("j1", true), SyntaxError);
  assert.equal(await readFile(file, "utf8"), "broken");
  await writeFile(file, "[]");
  await store.setSaved("j2", true);
  assert.deepEqual(await store.readIds(), new Set(["j2"]));
});
