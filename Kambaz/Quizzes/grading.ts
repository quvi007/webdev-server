// The one place quiz answers are graded. Used by Preview (nothing saved)
// and, in Step 9, by student attempts (saved). Grading only ever happens
// on the server, so a student can't send in a made-up score.
//
// answers: [{ question: <questionId>, answer: <value> }] where value is
//   MULTIPLE_CHOICE -> the chosen choice's _id (string)
//   TRUE_FALSE      -> true / false
//   FILL_IN_BLANK   -> the typed text
// Missing / unanswered questions simply score 0.

// "  Paris " and "paris" should match when the question ignores case.
// Extra spaces inside the answer are collapsed too ("New  York").
const normalize = (text, caseSensitive) => {
  const clean = String(text ?? "").trim().replace(/\s+/g, " ");
  return caseSensitive ? clean : clean.toLowerCase();
};

export function isCorrect(question, answer) {
  if (answer === undefined || answer === null || answer === "") return false;
  switch (question.type) {
    case "MULTIPLE_CHOICE": {
      const choice = (question.choices ?? []).find((c) => c._id === answer);
      return !!choice?.correct;
    }
    case "TRUE_FALSE":
      return typeof answer === "boolean" && answer === question.correctAnswer;
    case "FILL_IN_BLANK": {
      const given = normalize(answer, question.caseSensitive);
      return (
        given !== "" &&
        (question.possibleAnswers ?? []).some(
          (possible) => normalize(possible, question.caseSensitive) === given,
        )
      );
    }
    default:
      return false;
  }
}

export function gradeQuiz(quiz, answers = []) {
  const byQuestion = new Map(
    (Array.isArray(answers) ? answers : []).map((a) => [a?.question, a?.answer]),
  );
  const results = (quiz.questions ?? []).map((question) => {
    const answer = byQuestion.has(question._id) ? byQuestion.get(question._id) : null;
    const correct = isCorrect(question, answer);
    const pointsPossible = question.points || 0;
    return {
      question: question._id,
      answer,
      correct,
      pointsEarned: correct ? pointsPossible : 0,
      pointsPossible,
    };
  });
  return {
    score: results.reduce((sum, r) => sum + r.pointsEarned, 0),
    totalPoints: results.reduce((sum, r) => sum + r.pointsPossible, 0),
    results,
  };
}
