import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createApp } from "../src/app.js";

let server;
let baseUrl;

beforeAll(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://localhost:${port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe("nicelydone-capy-task-api", () => {
  it("GET /health returns ok", async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
  });

  it("GET /api/tasks returns all 12 tasks", async () => {
    const res = await fetch(`${baseUrl}/api/tasks`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBe(12);
    expect(body[0]).toHaveProperty("assigneeName");
  });

  it("GET /api/tasks?q=quia returns only tasks whose title contains the term", async () => {
    const res = await fetch(`${baseUrl}/api/tasks?q=quia`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.map((task) => task.id)).toEqual([5, 6, 7, 10]);
  });

  it("GET /api/tasks matches titles case-insensitively", async () => {
    const lower = await fetch(`${baseUrl}/api/tasks?q=quia`);
    const upper = await fetch(`${baseUrl}/api/tasks?q=QUIA`);
    expect(upper.status).toBe(200);
    expect(await upper.json()).toEqual(await lower.json());
  });

  it("GET /api/tasks?q= matches partial titles", async () => {
    const res = await fetch(`${baseUrl}/api/tasks?q=${encodeURIComponent("veniam")}`);
    const body = await res.json();
    expect(body.map((task) => task.id)).toEqual([3]);
  });

  it("GET /api/tasks?q= returns an empty list when nothing matches", async () => {
    const res = await fetch(`${baseUrl}/api/tasks?q=zzz`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it("GET /api/tasks?q= ignores a blank query", async () => {
    const res = await fetch(`${baseUrl}/api/tasks?q=%20`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.length).toBe(12);
  });

  it("POST /api/tasks creates a new task", async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Verify Capy baseline",
        assigneeId: 1,
        completed: false,
      }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.title).toBe("Verify Capy baseline");
    expect(body.assigneeId).toBe(1);
    expect(body.completed).toBe(false);
  });

  it("GET /api/tasks?q= still searches after a task without a title is created", async () => {
    const created = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(created.status).toBe(201);

    const res = await fetch(`${baseUrl}/api/tasks?q=quia`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.map((task) => task.id)).toEqual([5, 6, 7, 10]);
  });
});
