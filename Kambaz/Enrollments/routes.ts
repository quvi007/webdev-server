import EnrollmentsDao from "./dao";
import { currentUserOf, isFaculty } from "../auth";
export default function EnrollmentRoutes(app) {
  const dao = EnrollmentsDao();
  // Turns ":userId" into a real id. "current" means the signed-in user.
  // You must be signed in, and only faculty/admin may act on someone else.
  const resolveUserId = (req, res) => {
    const currentUser = currentUserOf(req);
    if (!currentUser) {
      res.sendStatus(401);
      return null;
    }
    const { userId } = req.params;
    if (userId === "current" || userId === currentUser._id) {
      return currentUser._id;
    }
    if (isFaculty(currentUser) || currentUser.role === "ADMIN") {
      return userId;
    }
    res.sendStatus(403);
    return null;
  };
  const findEnrollmentsForUser = async (req, res) => {
    const userId = resolveUserId(req, res);
    if (!userId) return;
    const enrollments = await dao.findEnrollmentsForUser(userId);
    res.json(enrollments);
  };
  const enrollUserInCourse = async (req, res) => {
    const userId = resolveUserId(req, res);
    if (!userId) return;
    const enrollment = await dao.enrollUserInCourse(
      userId,
      req.params.courseId,
    );
    res.json(enrollment);
  };
  const unenrollUserFromCourse = async (req, res) => {
    const userId = resolveUserId(req, res);
    if (!userId) return;
    await dao.unenrollUserFromCourse(userId, req.params.courseId);
    res.sendStatus(200);
  };
  app.get("/api/users/:userId/enrollments", findEnrollmentsForUser);
  app.post("/api/users/:userId/courses/:courseId", enrollUserInCourse);
  app.delete("/api/users/:userId/courses/:courseId", unenrollUserFromCourse);
}
