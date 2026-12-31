import http from "node:http";
import crypto from "node:crypto";

const VALID_PRIORITIES = new Set(["low", "medium", "high"]);
const MAX_BODY_BYTES = 1024 * 1024; // 1 MiB guard against oversized payloads

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Payload too large"), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("Invalid JSON body"), { statusCode: 400 }));
      }
    });

    req.on("error", reject);
  });
}

/**
 * Create the HTTP request handler and lifecycle state for the task service.
 */
export function createApp({ serviceName = "cloud-native-task-api", version = "1.0.0" } = {}) {
  const startedAt = Date.now();
  const tasks = new Map();
  let isReady = true;
  let totalRequests = 0;
  let tasksCreatedTotal = 0;

  const setReady = (ready) => {
    isReady = Boolean(ready);
  };

  const server = http.createServer(async (req, res) => {
    totalRequests += 1;
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const { pathname } = url;
    const method = req.method || "GET";

    if (method === "GET" && pathname === "/") {
      sendJson(res, 200, {
        service: serviceName,
        version,
        environment: process.env.NODE_ENV || "development",
        endpoints: ["/healthz", "/readyz", "/metrics", "/api/tasks"],
      });
      return;
    }

    if (method === "GET" && pathname === "/healthz") {
      sendJson(res, 200, {
        status: "ok",
        uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      });
      return;
    }

    if (method === "GET" && pathname === "/readyz") {
      sendJson(res, isReady ? 200 : 503, {
        status: isReady ? "ready" : "shutting_down",
      });
      return;
    }

    if (method === "GET" && pathname === "/metrics") {
      const uptimeSeconds = ((Date.now() - startedAt) / 1000).toFixed(2);
      const completedCount = Array.from(tasks.values()).filter((t) => t.completed).length;
      const metrics = [
        "# HELP http_requests_total Total HTTP requests handled.",
        "# TYPE http_requests_total counter",
        `http_requests_total ${totalRequests}`,
        "# HELP tasks_created_total Total tasks created since startup.",
        "# TYPE tasks_created_total counter",
        `tasks_created_total ${tasksCreatedTotal}`,
        "# HELP tasks_active Current number of stored tasks.",
        "# TYPE tasks_active gauge",
        `tasks_active ${tasks.size}`,
        "# HELP tasks_completed Current number of completed tasks.",
        "# TYPE tasks_completed gauge",
        `tasks_completed ${completedCount}`,
        "# HELP process_uptime_seconds Service uptime in seconds.",
        "# TYPE process_uptime_seconds gauge",
        `process_uptime_seconds ${uptimeSeconds}`,
        "",
      ].join("\n");

      res.writeHead(200, {
        "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
        "Content-Length": Buffer.byteLength(metrics),
      });
      res.end(metrics);
      return;
    }

    if (method === "GET" && pathname === "/api/tasks") {
      sendJson(res, 200, { tasks: Array.from(tasks.values()) });
      return;
    }

    if (method === "POST" && pathname === "/api/tasks") {
      try {
        const body = await readJsonBody(req);
        const title = typeof body.title === "string" ? body.title.trim() : "";
        if (!title) {
          sendJson(res, 400, { error: "Field 'title' is required and must be a non-empty string." });
          return;
        }
        const priority = body.priority ?? "medium";
        if (!VALID_PRIORITIES.has(priority)) {
          sendJson(res, 400, { error: "Field 'priority' must be one of: low, medium, high." });
          return;
        }

        const task = {
          id: crypto.randomUUID(),
          title,
          priority,
          completed: false,
          createdAt: new Date().toISOString(),
        };
        tasks.set(task.id, task);
        tasksCreatedTotal += 1;
        sendJson(res, 201, { task });
      } catch (err) {
        sendJson(res, err.statusCode || 400, { error: err.message });
      }
      return;
    }

    const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
    if (taskMatch) {
      const taskId = taskMatch[1];
      const existing = tasks.get(taskId);
      if (!existing) {
        sendJson(res, 404, { error: "Task not found." });
        return;
      }

      if (method === "PATCH") {
        try {
          const body = await readJsonBody(req);
          if (body.title !== undefined) {
            if (typeof body.title !== "string" || !body.title.trim()) {
              sendJson(res, 400, { error: "Field 'title' must be a non-empty string." });
              return;
            }
            existing.title = body.title.trim();
          }
          if (body.priority !== undefined) {
            if (!VALID_PRIORITIES.has(body.priority)) {
              sendJson(res, 400, { error: "Field 'priority' must be one of: low, medium, high." });
              return;
            }
            existing.priority = body.priority;
          }
          if (body.completed !== undefined) {
            if (typeof body.completed !== "boolean") {
              sendJson(res, 400, { error: "Field 'completed' must be a boolean." });
              return;
            }
            existing.completed = body.completed;
          }
          existing.updatedAt = new Date().toISOString();
          sendJson(res, 200, { task: existing });
        } catch (err) {
          sendJson(res, err.statusCode || 400, { error: err.message });
        }
        return;
      }

      if (method === "DELETE") {
        tasks.delete(taskId);
        sendJson(res, 200, { deleted: taskId });
        return;
      }
    }

    sendJson(res, 404, { error: "Route not found." });
  });

  return { server, setReady };
}
