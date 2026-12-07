import model from "./model";

export default function EnrollmentsDao() {
  async function findCoursesForUser(userId) {
    const enrollments = await model.find({ user: userId }).populate("course");
    // Skip enrollments whose course no longer exists (populate gives null).
    return enrollments
      .map((enrollment) => enrollment.course)
      .filter((course) => course);
  }
  async function findUsersForCourse(courseId) {
    const enrollments = await model.find({ course: courseId }).populate("user");
    return enrollments
      .map((enrollment) => enrollment.user)
      .filter((user) => user);
  }
  async function isUserEnrolled(userId, courseId) {
    return !!(await model.exists({ user: userId, course: courseId }));
  }
  function findEnrollmentsForUser(userId) {
    return model.find({ user: userId });
  }
  async function enrollUserInCourse(userId, courseId) {
    const existing = await model.findOne({ user: userId, course: courseId });
    if (existing) {
      return existing;
    }
    return model.create({
      _id: `${userId}-${courseId}`,
      user: userId,
      course: courseId,
    });
  }
  function unenrollUserFromCourse(userId, courseId) {
    return model.deleteOne({ user: userId, course: courseId });
  }
  function unenrollAllUsersFromCourse(courseId) {
    return model.deleteMany({ course: courseId });
  }
  return {
    findCoursesForUser,
    findUsersForCourse,
    findEnrollmentsForUser,
    isUserEnrolled,
    enrollUserInCourse,
    unenrollUserFromCourse,
    unenrollAllUsersFromCourse,
  };
}
