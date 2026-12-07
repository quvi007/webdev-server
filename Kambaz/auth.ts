// Reusable route guards. Express runs these before a route handler:
//   app.post("/api/things", requireFaculty, createThing);
// If a guard rejects the request it sends the response itself and the
// handler never runs; otherwise it calls next() to continue.

export const currentUserOf = (req) => req.session["currentUser"];

export const isFaculty = (user) => user?.role === "FACULTY";

// 401 Unauthorized: nobody is signed in.
export const requireSignedIn = (req, res, next) => {
  if (!currentUserOf(req)) {
    res.status(401).json({ message: "You must be signed in." });
    return;
  }
  next();
};

// 403 Forbidden: signed in, but not allowed to do this.
export const requireFaculty = (req, res, next) => {
  const user = currentUserOf(req);
  if (!user) {
    res.status(401).json({ message: "You must be signed in." });
    return;
  }
  if (!isFaculty(user)) {
    res.status(403).json({ message: "Only faculty can do this." });
    return;
  }
  next();
};
