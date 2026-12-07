import AttemptsDao from "./dao";
import QuizzesDao from "../Quizzes/dao";
import EnrollmentsDao from "../Enrollments/dao";
import { currentUserOf, isFaculty, requireSignedIn } from "../auth";
import { gradeQuiz } from "../Quizzes/grading";
import { availabilityOf, attemptsAllowed } from "../Quizzes/availability";
import { toReviewView } from "../Quizzes/studentView";

// Students submit attempts and review their own latest attempt.
// Every rule is enforced here, not just hidden in the UI:
//   - only students (faculty use Preview), only in their own courses
//   - only published, currently available quizzes
//   - no more attempts than the quiz allows
//   - a submitted attempt is never changed (there is no update route)
export default function AttemptRoutes(app) {
  const dao = AttemptsDao();
  const quizzesDao = QuizzesDao();
  const enrollmentsDao = EnrollmentsDao();

  // Loads :quizId for the signed-in student, or answers with an error.
  const loadQuizForStudent = async (req, res) => {
    const user = currentUserOf(req);
    if (isFaculty(user)) {
      res.status(403).json({ message: "Faculty don't take quizzes; use Preview instead." });
      return null;
    }
    const quiz = await quizzesDao.findQuizById(req.params.quizId);
    if (!quiz || !quiz.published) {
      res.status(404).json({ message: "Quiz not found." });
      return null;
    }
    if (!(await enrollmentsDao.isUserEnrolled(user._id, quiz.course))) {
      res.status(403).json({ message: "You are not in this course." });
      return null;
    }
    return quiz;
  };

  // Seconds of slack after the time limit, for network delay when the
  // browser auto-submits at 0:00.
  const GRACE_SECONDS = 30;

  // The start time of an attempt is kept in the student's session, keyed
  // by quiz and attempt number, between "start" and "submit".
  const startKey = (quizId, attemptNumber) => `${quizId}:${attemptNumber}`;
  const startsOf = (req) => (req.session["quizStarts"] ??= {});

  // Checks shared by start and submit. Returns the number of attempts
  // already used, or null after sending an error.
  const checkCanAttempt = async (req, res, quiz) => {
    const availability = availabilityOf(quiz);
    if (availability !== "AVAILABLE") {
      res.status(403).json({
        message: availability === "CLOSED" ? "This quiz is closed." : "This quiz is not available yet.",
      });
      return null;
    }
    const used = await dao.countAttempts(quiz._id, currentUserOf(req)._id);
    if (used >= attemptsAllowed(quiz)) {
      res.status(403).json({ message: "You have no attempts left for this quiz." });
      return null;
    }
    return used;
  };

  // Called when the student begins. Checks the access code and records
  // the start time. Calling it again (e.g. after a page refresh) keeps the
  // original start time, so refreshing doesn't reset the timer.
  const startAttempt = async (req, res) => {
    const quiz = await loadQuizForStudent(req, res);
    if (!quiz) return;
    const used = await checkCanAttempt(req, res, quiz);
    if (used === null) return;
    if (quiz.accessCode && req.body?.accessCode !== quiz.accessCode) {
      res.status(403).json({ message: "Incorrect access code." });
      return;
    }
    const starts = startsOf(req);
    const key = startKey(quiz._id, used + 1);
    starts[key] ??= new Date().toISOString();
    const elapsed = (Date.now() - new Date(starts[key]).getTime()) / 1000;
    res.json({
      attemptNumber: used + 1,
      startedAt: starts[key],
      // Remaining time instead of a deadline: the browser's clock may not
      // match the server's, but "N seconds from now" works on any clock.
      remainingSeconds: quiz.timeLimit > 0 ? Math.max(0, Math.round(quiz.timeLimit * 60 - elapsed)) : null,
    });
  };

  const submitAttempt = async (req, res) => {
    const quiz = await loadQuizForStudent(req, res);
    if (!quiz) return;
    const user = currentUserOf(req);
    const used = await checkCanAttempt(req, res, quiz);
    if (used === null) return;

    const starts = startsOf(req);
    const key = startKey(quiz._id, used + 1);
    if (!starts[key]) {
      // Also covers the access code: only /start can create this entry.
      res.status(403).json({ message: "Start the quiz before submitting it." });
      return;
    }
    const startedAt = new Date(starts[key]);
    const elapsed = (Date.now() - startedAt.getTime()) / 1000;
    if (quiz.timeLimit > 0 && elapsed > quiz.timeLimit * 60 + GRACE_SECONDS) {
      delete starts[key];
      res.status(403).json({ message: "The time limit for this attempt has passed." });
      return;
    }

    const graded = gradeQuiz(quiz, req.body?.answers);
    try {
      const attempt = await dao.createAttempt({
        quiz: quiz._id,
        course: quiz.course,
        user: user._id,
        attemptNumber: used + 1,
        answers: graded.results,
        score: graded.score,
        totalPoints: graded.totalPoints,
        startedAt,
      });
      delete starts[key];
      res.json(attempt);
    } catch (error) {
      // 11000 = duplicate key: the same attempt number was just saved by a
      // parallel request (e.g. a double click on Submit).
      if (error.code === 11000) {
        res.status(409).json({ message: "This attempt was already submitted." });
        return;
      }
      throw error;
    }
  };

  // The student's latest attempt (or null) plus how many attempts they've
  // used, and the quiz as they may review it (answers only if allowed).
  const findLatestAttempt = async (req, res) => {
    const quiz = await loadQuizForStudent(req, res);
    if (!quiz) return;
    const user = currentUserOf(req);
    const [attempt, used] = await Promise.all([
      dao.findLatestAttempt(quiz._id, user._id),
      dao.countAttempts(quiz._id, user._id),
    ]);
    res.json({
      attempt,
      attemptsUsed: used,
      attemptsAllowed: attemptsAllowed(quiz),
      // Correct answers are only ever sent after the student has submitted.
      quiz: attempt ? toReviewView(quiz) : null,
    });
  };

  // For the quiz list: { quizId: { score, totalPoints, attemptNumber, submittedAt } }
  const findLatestAttemptsInCourse = async (req, res) => {
    const user = currentUserOf(req);
    const { courseId } = req.params;
    if (!(await enrollmentsDao.isUserEnrolled(user._id, courseId))) {
      res.status(403).json({ message: "You are not in this course." });
      return;
    }
    const latest = await dao.findLatestAttemptsInCourse(courseId, user._id);
    const summary = {};
    Object.entries(latest).forEach(([quizId, a]) => {
      summary[quizId] = {
        score: a.score,
        totalPoints: a.totalPoints,
        attemptNumber: a.attemptNumber,
        submittedAt: a.submittedAt,
      };
    });
    res.json(summary);
  };

  app.post("/api/quizzes/:quizId/attempts/start", requireSignedIn, startAttempt);
  app.post("/api/quizzes/:quizId/attempts", requireSignedIn, submitAttempt);
  app.get("/api/quizzes/:quizId/attempts/latest", requireSignedIn, findLatestAttempt);
  app.get("/api/courses/:courseId/attempts/latest", requireSignedIn, findLatestAttemptsInCourse);
}
