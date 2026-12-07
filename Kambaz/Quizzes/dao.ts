import model from "./model";
import { v4 as uuidv4 } from "uuid";

export default function QuizzesDao() {
  function findQuizzesForCourse(courseId) {
    return model.find({ course: courseId }).sort({ createdAt: 1 });
  }
  function findQuizById(quizId) {
    return model.findById(quizId);
  }
  function createQuiz(quiz) {
    // Any field left out gets the schema default (title, settings, ...).
    return model.create({ ...quiz, _id: uuidv4() });
  }
  function updateQuiz(quizId, quizUpdates) {
    return model.findByIdAndUpdate(
      quizId,
      { $set: quizUpdates },
      // Return the saved document, and check enums/min values on update too
      // (Mongoose only validates on create unless asked).
      { returnDocument: "after", runValidators: true },
    );
  }
  function deleteQuiz(quizId) {
    return model.deleteOne({ _id: quizId });
  }
  function deleteQuizzesForCourse(courseId) {
    return model.deleteMany({ course: courseId });
  }
  return {
    findQuizzesForCourse,
    findQuizById,
    createQuiz,
    updateQuiz,
    deleteQuiz,
    deleteQuizzesForCourse,
  };
}
