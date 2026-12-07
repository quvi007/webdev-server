import model from "./model";
import { v4 as uuidv4 } from "uuid";

export default function AttemptsDao() {
  function createAttempt(attempt) {
    return model.create({ ...attempt, _id: uuidv4() });
  }
  function countAttempts(quizId, userId) {
    return model.countDocuments({ quiz: quizId, user: userId });
  }
  // Highest attempt number = the most recent one.
  function findLatestAttempt(quizId, userId) {
    return model.findOne({ quiz: quizId, user: userId }).sort({ attemptNumber: -1 });
  }
  // For the quiz list: the latest attempt of this user for every quiz in
  // the course, as { quizId: attempt }.
  async function findLatestAttemptsInCourse(courseId, userId) {
    const attempts = await model
      .find({ course: courseId, user: userId })
      .sort({ attemptNumber: 1 });
    const latest = {};
    attempts.forEach((a) => {
      latest[a.quiz] = a; // later attempts overwrite earlier ones
    });
    return latest;
  }
  function deleteAttemptsForQuiz(quizId) {
    return model.deleteMany({ quiz: quizId });
  }
  function deleteAttemptsForCourse(courseId) {
    return model.deleteMany({ course: courseId });
  }
  return {
    createAttempt,
    countAttempts,
    findLatestAttempt,
    findLatestAttemptsInCourse,
    deleteAttemptsForQuiz,
    deleteAttemptsForCourse,
  };
}
