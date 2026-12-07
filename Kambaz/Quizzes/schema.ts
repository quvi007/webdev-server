import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";

// Questions (and their choices) are stored *inside* the quiz document.
// They are always edited and saved together with their quiz, so embedding
// means one read / one write instead of joining two collections.

export const QUESTION_TYPES = ["MULTIPLE_CHOICE", "TRUE_FALSE", "FILL_IN_BLANK"];
export const QUIZ_TYPES = [
  "GRADED_QUIZ",
  "PRACTICE_QUIZ",
  "GRADED_SURVEY",
  "UNGRADED_SURVEY",
];
export const ASSIGNMENT_GROUPS = ["QUIZZES", "EXAMS", "ASSIGNMENTS", "PROJECT"];

// One option of a multiple choice question.
const choiceSchema = new mongoose.Schema({
  _id: { type: String, default: () => uuidv4() },
  text: { type: String, default: "" },
  correct: { type: Boolean, default: false },
});

const questionSchema = new mongoose.Schema({
  _id: { type: String, default: () => uuidv4() },
  type: { type: String, enum: QUESTION_TYPES, default: "MULTIPLE_CHOICE" },
  title: { type: String, default: "New Question" },
  points: { type: Number, default: 1, min: 0 },
  question: { type: String, default: "" }, // HTML from the WYSIWYG editor
  // MULTIPLE_CHOICE: exactly one choice has correct: true
  choices: { type: [choiceSchema], default: [] },
  // TRUE_FALSE: the right answer
  correctAnswer: { type: Boolean, default: true },
  // FILL_IN_BLANK: any of these is accepted
  possibleAnswers: { type: [String], default: [] },
  caseSensitive: { type: Boolean, default: false },
});

const quizSchema = new mongoose.Schema(
  {
    _id: String,
    course: { type: String, ref: "CourseModel", required: true },
    title: { type: String, default: "New Quiz" },
    description: { type: String, default: "" }, // HTML
    quizType: { type: String, enum: QUIZ_TYPES, default: "GRADED_QUIZ" },
    assignmentGroup: { type: String, enum: ASSIGNMENT_GROUPS, default: "QUIZZES" },
    shuffleAnswers: { type: Boolean, default: true },
    timeLimit: { type: Number, default: 20, min: 0 }, // minutes; 0 = no limit
    multipleAttempts: { type: Boolean, default: false },
    howManyAttempts: { type: Number, default: 1, min: 1 },
    showCorrectAnswers: { type: Boolean, default: true },
    accessCode: { type: String, default: "" },
    oneQuestionAtATime: { type: Boolean, default: true },
    webcamRequired: { type: Boolean, default: false },
    lockQuestionsAfterAnswering: { type: Boolean, default: false },
    dueDate: { type: Date, default: null },
    availableDate: { type: Date, default: null },
    untilDate: { type: Date, default: null },
    published: { type: Boolean, default: false },
    questions: { type: [questionSchema], default: [] },
  },
  {
    collection: "quizzes",
    timestamps: true, // adds createdAt / updatedAt
    id: false, // don't add a duplicate "id" field next to "_id"
    // Include the virtual fields below whenever a quiz is sent as JSON.
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Virtuals are computed on read and never stored, so they can't go stale.
// Points is always the sum of the question points.
quizSchema.virtual("points").get(function () {
  return (this.questions ?? []).reduce((sum, q) => sum + (q.points || 0), 0);
});
quizSchema.virtual("questionCount").get(function () {
  return (this.questions ?? []).length;
});

export default quizSchema;
