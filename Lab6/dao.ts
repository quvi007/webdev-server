import model from "./model";
import { v4 as uuidv4 } from "uuid";

export default function TodosDao() {
  function findAllTodos() {
    return model.find();
  }
  function findTodosByCompleted(completed) {
    return model.find({ completed });
  }
  function findTodoById(todoId) {
    return model.findById(todoId);
  }
  function createTodo(todo) {
    const newTodo = { ...todo, _id: uuidv4() };
    return model.create(newTodo);
  }
  function updateTodo(todoId, todoUpdates) {
    return model.findByIdAndUpdate(
      todoId,
      { $set: todoUpdates },
      { returnDocument: "after" },
    );
  }
  function deleteTodo(todoId) {
    return model.deleteOne({ _id: todoId });
  }
  return {
    findAllTodos,
    findTodosByCompleted,
    findTodoById,
    createTodo,
    updateTodo,
    deleteTodo,
  };
}
