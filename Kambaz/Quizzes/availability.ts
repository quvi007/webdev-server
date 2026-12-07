// Same rules the client uses for the "Closed / Available / Not available
// until" text, checked again on the server so a student can't submit a
// closed quiz by calling the API directly.
export function availabilityOf(quiz, now = new Date()) {
  if (quiz.untilDate && now > new Date(quiz.untilDate)) return "CLOSED";
  if (quiz.availableDate && now < new Date(quiz.availableDate)) return "NOT_YET";
  return "AVAILABLE";
}

export const attemptsAllowed = (quiz) =>
  quiz.multipleAttempts ? Math.max(1, quiz.howManyAttempts || 1) : 1;
