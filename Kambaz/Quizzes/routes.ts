import QuizzesDao from "./dao";
import EnrollmentsDao from "../Enrollments/dao";
import AttemptsDao from "../Attempts/dao";
import { currentUserOf, isFaculty, requireFaculty, requireSignedIn } from "../auth";
import { toStudentView } from "./studentView";
import { gradeQuiz } from "./grading";

// Who can do what:
//   - You must be a member (enrolled) of the quiz's course. Faculty are
//     enrolled in the courses they create, so faculty can only manage
//     quizzes in their own courses.
//   - Faculty see everything and can create / edit / delete.
//   - Students only see published quizzes, with the answers removed.

// Fields the client may never set directly through PUT.
const PROTECTED_FIELDS = ["_id", "course", "createdAt", "updatedAt", "points", "questionCount"];

export default function QuizRoutes(app) {
  const dao = QuizzesDao();
  const enrollmentsDao = EnrollmentsDao();
  const attemptsDao = AttemptsDao();

  const isMember = (req, courseId) =>
    enrollmentsDao.isUserEnrolled(currentUserOf(req)._id, courseId);

  // Shape a quiz for whoever is asking.
  const viewFor = (req, quiz) =>
    isFaculty(currentUserOf(req)) ? quiz.toJSON() : toStudentView(quiz);

  // Loads :quizId and checks course membership (and, for students, that it
  // is published). Sends 403/404 itself and returns null when not allowed.
  const loadQuiz = async (req, res) => {
    const quiz = await dao.findQuizById(req.params.quizId);
    const visible =
      quiz && (isFaculty(currentUserOf(req)) || quiz.published);
    if (!visible) {
      // Same answer whether it doesn't exist or is unpublished, so students
      // can't discover hidden quizzes by guessing ids.
      res.status(404).json({ message: "Quiz not found." });
      return null;
    }
    if (!(await isMember(req, quiz.course))) {
      res.status(403).json({ message: "You are not in this course." });
      return null;
    }
    return quiz;
  };

  const findQuizzesForCourse = async (req, res) => {
    const { courseId } = req.params;
    if (!(await isMember(req, courseId))) {
      res.status(403).json({ message: "You are not in this course." });
      return;
    }
    let quizzes = await dao.findQuizzesForCourse(courseId);
    if (!isFaculty(currentUserOf(req))) {
      quizzes = quizzes.filter((quiz) => quiz.published);
    }
    res.json(quizzes.map((quiz) => viewFor(req, quiz)));
  };

  const createQuizForCourse = async (req, res) => {
    const { courseId } = req.params;
    if (!(await isMember(req, courseId))) {
      res.status(403).json({ message: "You are not in this course." });
      return;
    }
    const body = { ...req.body };
    PROTECTED_FIELDS.forEach((field) => delete body[field]);
    const quiz = await dao.createQuiz({ ...body, course: courseId });
    res.json(quiz);
  };

  const findQuizById = async (req, res) => {
    const quiz = await loadQuiz(req, res);
    if (!quiz) return;
    res.json(viewFor(req, quiz));
  };

  const updateQuiz = async (req, res) => {
    const quiz = await loadQuiz(req, res);
    if (!quiz) return;
    const updates = { ...req.body };
    PROTECTED_FIELDS.forEach((field) => delete updates[field]);
    try {
      const updated = await dao.updateQuiz(quiz._id, updates);
      res.json(updated);
    } catch (error) {
      // Bad input (e.g. an unknown quizType or negative points) is the
      // client's mistake: answer 400 with the reason instead of crashing.
      if (error.name === "ValidationError" || error.name === "CastError") {
        res.status(400).json({ message: error.message });
        return;
      }
      throw error;
    }
  };

  const deleteQuiz = async (req, res) => {
    const quiz = await loadQuiz(req, res);
    if (!quiz) return;
    await attemptsDao.deleteAttemptsForQuiz(quiz._id);
    const status = await dao.deleteQuiz(quiz._id);
    res.json(status);
  };

  // Faculty preview: grade the submitted answers and send the result back.
  // Nothing is stored, so previews never count as attempts.
  const previewQuiz = async (req, res) => {
    const quiz = await loadQuiz(req, res);
    if (!quiz) return;
    res.json(gradeQuiz(quiz, req.body?.answers));
  };

  app.get("/api/courses/:courseId/quizzes", requireSignedIn, findQuizzesForCourse);
  app.post("/api/quizzes/:quizId/preview", requireFaculty, previewQuiz);
  app.post("/api/courses/:courseId/quizzes", requireFaculty, createQuizForCourse);
  app.get("/api/quizzes/:quizId", requireSignedIn, findQuizById);
  app.put("/api/quizzes/:quizId", requireFaculty, updateQuiz);
  app.delete("/api/quizzes/:quizId", requireFaculty, deleteQuiz);
}
