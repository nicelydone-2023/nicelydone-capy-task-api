import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "..", "data", "tasks.json");

export function loadTasks() {
  const raw = fs.readFileSync(DATA_PATH, "utf-8");
  return JSON.parse(raw);
}

export function createApp() {
  const app = express();
  app.use(express.json());

  const tasks = loadTasks();

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "nicelydone-capy-task-api" });
  });

  app.get("/api/tasks", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!q) {
      res.status(200).json(tasks);
      return;
    }

    const needle = q.toLowerCase();
    res.status(200).json(
      tasks.filter(
        (task) =>
          typeof task.title === "string" &&
          task.title.toLowerCase().includes(needle),
      ),
    );
  });

  app.post("/api/tasks", (req, res) => {
    const { title, assigneeId, completed = false } = req.body ?? {};
    const nextId = tasks.length > 0 ? Math.max(...tasks.map((t) => t.id)) + 1 : 1;
    const newTask = {
      id: nextId,
      title,
      assigneeId,
      completed: Boolean(completed),
    };
    tasks.push(newTask);
    res.status(201).json(newTask);
  });

  return app;
}
