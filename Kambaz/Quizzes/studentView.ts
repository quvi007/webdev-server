// What a student is allowed to see of a quiz *before* submitting it.
//
// Anything in a JSON response can be read in the browser's dev tools, so
// hiding the answers in the UI is not enough: they must never be sent.
// This removes every field that would reveal a correct answer, plus the
// access code (which would defeat its purpose).

// What a student may see when reviewing their submitted attempt. With
// "Show Correct Answers" on, the answers are included (but never the
// access code); otherwise it's the same as before submitting.
export function toReviewView(quiz) {
  if (!quiz.showCorrectAnswers) return toStudentView(quiz);
  const { accessCode, ...rest } = quiz.toJSON();
  return { ...rest, hasAccessCode: !!accessCode };
}

export function toStudentView(quiz) {
  // toJSON() turns the Mongoose document into a plain object and includes
  // the virtuals (points, questionCount), which students do get to see.
  const { accessCode, questions = [], ...rest } = quiz.toJSON();
  return {
    ...rest,
    hasAccessCode: !!accessCode,
    questions: questions.map(
      ({ correctAnswer, possibleAnswers, caseSensitive, choices = [], ...q }) => ({
        ...q,
        choices: choices.map(({ correct, ...choice }) => choice),
      }),
    ),
  };
}
