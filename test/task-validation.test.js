import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createApp } from "../src/app.js";

let server;
let baseUrl;

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => {
    server.once("listening", resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

function postTask(payload) {
  return fetch(`${baseUrl}/api/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

async function getTasks() {
  const res = await fetch(`${baseUrl}/api/tasks`);
  return res.json();
}

async function expectRejected(payload, expectedCode) {
  const res = await postTask(payload);
  expect(res.status).toBe(400);
  expect(res.headers.get("content-type")).toMatch(/application\/json/);
  const body = await res.json();
  expect(body.error.code).toBe(expectedCode);
  expect(typeof body.error.message).toBe("string");
  expect(body.error.message.length).toBeGreaterThan(0);
  return body.error;
}

describe("POST /api/tasks validation", () => {
  it("rejects a missing title", async () => {
    const error = await expectRejected({ assigneeId: 1 }, "INVALID_TITLE");
    expect(error.message).toMatch(/title/i);
  });

  it("rejects a non-string title", async () => {
    await expectRejected({ title: 42, assigneeId: 1 }, "INVALID_TITLE");
  });

  it("rejects an empty title", async () => {
    const error = await expectRejected({ title: "", assigneeId: 1 }, "INVALID_TITLE");
    expect(error.message).toMatch(/empty|whitespace/i);
  });

  it("rejects a whitespace-only title", async () => {
    const error = await expectRejected({ title: "   \t\n ", assigneeId: 1 }, "INVALID_TITLE");
    expect(error.message).toMatch(/empty|whitespace/i);
  });

  it("rejects a title longer than 80 characters", async () => {
    const error = await expectRejected({ title: "a".repeat(81), assigneeId: 1 }, "INVALID_TITLE");
    expect(error.message).toMatch(/80/);
  });

  it("rejects an unknown assigneeId", async () => {
    const error = await expectRejected({ title: "Valid title", assigneeId: 999 }, "UNKNOWN_ASSIGNEE");
    expect(error.message).toMatch(/assigneeId/);
  });

  it("rejects a missing assigneeId", async () => {
    await expectRejected({ title: "Valid title" }, "MISSING_ASSIGNEE");
  });

  it("accepts a title of exactly 80 characters", async () => {
    const title = "a".repeat(80);
    const res = await postTask({ title, assigneeId: 1 });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.title).toBe(title);
    expect(body.title.length).toBe(80);
  });

  it("trims surrounding whitespace from an accepted title", async () => {
    const res = await postTask({ title: "  Ship the validation  ", assigneeId: 1 });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.title).toBe("Ship the validation");
    expect(body.assigneeId).toBe(1);
    expect(body.assigneeName).toBe("Leanne Graham");
  });

  it("does not create a task when the input is rejected", async () => {
    const before = await getTasks();
    await expectRejected({ title: "   ", assigneeId: 1 }, "INVALID_TITLE");
    await expectRejected({ title: "Valid title", assigneeId: 999 }, "UNKNOWN_ASSIGNEE");
    const after = await getTasks();
    expect(after.length).toBe(before.length);
  });
});

async function expectDuplicate(payload) {
  const res = await postTask(payload);
  expect(res.status).toBe(409);
  expect(res.headers.get("content-type")).toMatch(/application\/json/);
  const body = await res.json();
  expect(body.error.code).toBe("DUPLICATE_TITLE");
  expect(body.error.message).toMatch(/already exists/i);
  return body.error;
}

describe("POST /api/tasks duplicate titles", () => {
  it("rejects an exact duplicate of a stored title", async () => {
    await expectDuplicate({ title: "delectus aut autem", assigneeId: 1 });
  });

  it("rejects a duplicate that differs only by letter case", async () => {
    await expectDuplicate({ title: "Delectus Aut Autem", assigneeId: 1 });
    await expectDuplicate({ title: "DELECTUS AUT AUTEM", assigneeId: 1 });
  });

  it("rejects a duplicate that differs only by surrounding whitespace", async () => {
    await expectDuplicate({ title: "  delectus aut autem  ", assigneeId: 1 });
    await expectDuplicate({ title: "\tdelectus aut autem\n", assigneeId: 1 });
  });

  it("rejects a duplicate of a task created in this session", async () => {
    const created = await postTask({ title: "Duplicate Probe", assigneeId: 1 });
    expect(created.status).toBe(201);

    await expectDuplicate({ title: "Duplicate Probe", assigneeId: 1 });
    await expectDuplicate({ title: "duplicate probe", assigneeId: 1 });
    await expectDuplicate({ title: "  Duplicate Probe  ", assigneeId: 1 });
  });

  it("accepts a title that is not a duplicate", async () => {
    const res = await postTask({ title: "Duplicate Probe Two", assigneeId: 1 });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.title).toBe("Duplicate Probe Two");
  });

  it("does not create a task when the title is a duplicate", async () => {
    const before = await getTasks();
    await expectDuplicate({ title: "delectus aut autem", assigneeId: 1 });
    await expectDuplicate({ title: "DuPlIcAtE PrObE", assigneeId: 1 });
    const after = await getTasks();
    expect(after.length).toBe(before.length);
  });
});
