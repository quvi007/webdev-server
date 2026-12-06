import mongoose from "mongoose";
import TodosDao from "./dao";

const STATES = ["disconnected", "connected", "connecting", "disconnecting"];

export default function Lab6(app) {
  const dao = TodosDao();

  const status = (req, res) => {
    if (!process.env.DATABASE_CONNECTION_STRING) {
      res.json({
        mongo: false,
        database: "not configured",
        note: "DATABASE_CONNECTION_STRING is not set.",
      });
      return;
    }
    const { readyState, name } = mongoose.connection;
    const connected = readyState === 1;
    res.json({
      mongo: connected,
      database: connected ? name : STATES[readyState] ?? "unknown",
      state: STATES[readyState] ?? "unknown",
      ...(connected ? {} : { note: "Mongoose is not connected to MongoDB." }),
    });
  };

  const findTodos = async (req, res) => {
    const { completed } = req.query;
    if (completed !== undefined) {
      const todos = await dao.findTodosByCompleted(completed === "true");
      res.json(todos);
      return;
    }
    const todos = await dao.findAllTodos();
    res.json(todos);
  };
  const findTodoById = async (req, res) => {
    const todo = await dao.findTodoById(req.params.todoId);
    if (!todo) {
      res.status(404).json({ message: `Todo ${req.params.todoId} not found` });
      return;
    }
    res.json(todo);
  };
  const createTodo = async (req, res) => {
    const todo = await dao.createTodo(req.body);
    res.json(todo);
  };
  const updateTodo = async (req, res) => {
    const todo = await dao.updateTodo(req.params.todoId, req.body);
    if (!todo) {
      res.status(404).json({ message: `Todo ${req.params.todoId} not found` });
      return;
    }
    res.json(todo);
  };
  const deleteTodo = async (req, res) => {
    const status = await dao.deleteTodo(req.params.todoId);
    res.send(status);
  };

  app.get("/lab6/status", status);
  app.get("/lab6/todos", findTodos);
  app.get("/lab6/todos/:todoId", findTodoById);
  app.post("/lab6/todos", createTodo);
  app.put("/lab6/todos/:todoId", updateTodo);
  app.delete("/lab6/todos/:todoId", deleteTodo);
}
