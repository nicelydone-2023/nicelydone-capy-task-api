import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "..", "data", "tasks.json");
const TITLE_MAX_LENGTH = 80;

export function loadTasks() {
  const raw = fs.readFileSync(DATA_PATH, "utf-8");
  return JSON.parse(raw);
}

function normalizeTitle(title) {
  return title.trim().toLowerCase();
}

function validateTaskInput(input, { assignees, titles }) {
  if (typeof input.title !== "string") {
    return {
      error: { code: "INVALID_TITLE", message: "title is required and must be a string." },
    };
  }

  const title = input.title.trim();

  if (title.length === 0) {
    return {
      error: { code: "INVALID_TITLE", message: "title must not be empty or whitespace only." },
    };
  }

  if (title.length > TITLE_MAX_LENGTH) {
    return {
      error: {
        code: "INVALID_TITLE",
        message: `title must be at most ${TITLE_MAX_LENGTH} characters.`,
      },
    };
  }

  if (titles.has(normalizeTitle(title))) {
    return {
      status: 409,
      error: { code: "DUPLICATE_TITLE", message: "A task with the same title already exists." },
    };
  }

  const { assigneeId } = input;

  if (assigneeId === undefined || assigneeId === null) {
    return { error: { code: "MISSING_ASSIGNEE", message: "assigneeId is required." } };
  }

  if (!assignees.has(assigneeId)) {
    const known = [...assignees.keys()].join(", ");
    return {
      error: {
        code: "UNKNOWN_ASSIGNEE",
        message: `assigneeId must reference a known assignee. Known assignees: ${known}.`,
      },
    };
  }

  return { value: { title, assigneeId, assigneeName: assignees.get(assigneeId) } };
}

export function createApp() {
  const app = express();
  app.use(express.json());

  const tasks = loadTasks();
  const assignees = new Map(tasks.map((task) => [task.assigneeId, task.assigneeName]));
  const titles = new Set(tasks.map((task) => normalizeTitle(task.title)));

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "nicelydone-capy-task-api" });
  });

  app.get("/api/tasks", (_req, res) => {
    res.status(200).json(tasks);
  });

  app.post("/api/tasks", (req, res) => {
    const input = req.body ?? {};
    const { status, value, error } = validateTaskInput(input, { assignees, titles });

    if (error) {
      return res.status(status ?? 400).json({ error });
    }

    const { title, assigneeId, assigneeName } = value;
    const nextId = tasks.length > 0 ? Math.max(...tasks.map((t) => t.id)) + 1 : 1;
    const newTask = {
      id: nextId,
      title,
      completed: Boolean(input.completed ?? false),
      assigneeId,
      assigneeName,
    };

    tasks.push(newTask);
    titles.add(normalizeTitle(newTask.title));
    res.status(201).json(newTask);
  });

  return app;
}
