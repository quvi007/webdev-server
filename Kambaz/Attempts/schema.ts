import mongoose from "mongoose";

// One submitted attempt of one student at one quiz. Attempts live in their
// own collection (not inside the quiz) because there are many per quiz and
// each belongs to a single student, so each student's answers are stored
// separately from everyone else's.

// The graded answer to one question, as returned by grading.ts.
const gradedAnswerSchema = new mongoose.Schema(
  {
    question: String, // question _id inside the quiz
    // A choice id (string), true/false, or typed text. Mixed = any type.
    answer: mongoose.Schema.Types.Mixed,
    correct: Boolean,
    pointsEarned: Number,
    pointsPossible: Number,
  },
  { _id: false },
);

const attemptSchema = new mongoose.Schema(
  {
    _id: String,
    quiz: { type: String, ref: "QuizModel", required: true },
    course: { type: String, ref: "CourseModel", required: true },
    user: { type: String, ref: "UserModel", required: true },
    attemptNumber: { type: Number, required: true }, // 1, 2, 3, ...
    answers: { type: [gradedAnswerSchema], default: [] },
    score: Number,
    totalPoints: Number,
    startedAt: Date, // when the student clicked Start (for the time limit)
    submittedAt: { type: Date, default: () => new Date() },
  },
  { collection: "attempts" },
);

// A student can't have two attempts with the same number for one quiz.
// If two submits race each other (double click), the database rejects the
// second one instead of quietly giving the student an extra attempt.
attemptSchema.index({ quiz: 1, user: 1, attemptNumber: 1 }, { unique: true });

export default attemptSchema;
