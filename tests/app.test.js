import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

async function startTestServer() {
  const { server, setReady } = createApp();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    setReady,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test("health, readiness, and prometheus metrics endpoints work", async () => {
  const srv = await startTestServer();
  try {
    const rootRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(rootRes.status, 200);
    const rootJson = await rootRes.json();
    assert.equal(rootJson.service, "cloud-native-task-api");

    const healthRes = await fetch(`${srv.baseUrl}/healthz`);
    assert.equal(healthRes.status, 200);
    assert.equal((await healthRes.json()).status, "ok");

    const readyRes = await fetch(`${srv.baseUrl}/readyz`);
    assert.equal(readyRes.status, 200);
    assert.equal((await readyRes.json()).status, "ready");

    srv.setReady(false);
    const notReadyRes = await fetch(`${srv.baseUrl}/readyz`);
    assert.equal(notReadyRes.status, 503);
    assert.equal((await notReadyRes.json()).status, "shutting_down");

    const metricsRes = await fetch(`${srv.baseUrl}/metrics`);
    assert.equal(metricsRes.status, 200);
    const metricsText = await metricsRes.text();
    assert.match(metricsText, /http_requests_total 5/);
    assert.match(metricsText, /process_uptime_seconds /);
  } finally {
    await srv.close();
  }
});

test("tasks CRUD lifecycle and validation", async () => {
  const srv = await startTestServer();
  try {
    // Reject missing title
    const badRes = await fetch(`${srv.baseUrl}/api/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ priority: "high" }),
    });
    assert.equal(badRes.status, 400);

    // Create task
    const createRes = await fetch(`${srv.baseUrl}/api/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Configure Kubernetes probes", priority: "high" }),
    });
    assert.equal(createRes.status, 201);
    const { task } = await createRes.json();
    assert.equal(task.title, "Configure Kubernetes probes");
    assert.equal(task.priority, "high");
    assert.equal(task.completed, false);

    // List tasks
    const listRes = await fetch(`${srv.baseUrl}/api/tasks`);
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.tasks.length, 1);

    // Update task
    const patchRes = await fetch(`${srv.baseUrl}/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal((await patchRes.json()).task.completed, true);

    // Delete task
    const delRes = await fetch(`${srv.baseUrl}/api/tasks/${task.id}`, { method: "DELETE" });
    assert.equal(delRes.status, 200);

    // Confirm 404 after delete
    const missingRes = await fetch(`${srv.baseUrl}/api/tasks/${task.id}`, { method: "DELETE" });
    assert.equal(missingRes.status, 404);
  } finally {
    await srv.close();
  }
});
