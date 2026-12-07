import UsersDao from "./dao";
import { currentUserOf, isFaculty } from "../auth";

// Faculty and admins manage other people (the People table); everyone
// else can only change their own account.
const canManageUsers = (user) => isFaculty(user) || user?.role === "ADMIN";

// Only these two roles can be chosen at sign up.
const SIGNUP_ROLES = ["FACULTY", "STUDENT"];

export default function UserRoutes(app) {
  const dao = UsersDao();
  const signup = async (req, res) => {
    const { username, password } = req.body ?? {};
    // Without this, an empty username reaches the database, fails its
    // "required" rule and crashes the request with a 500.
    if (!username?.trim() || !password) {
      res.status(400).json({ message: "Username and password are required" });
      return;
    }
    const existing = await dao.findUserByUsername(username);
    if (existing) {
      // 409 Conflict: the request is fine, but clashes with existing data.
      res.status(409).json({ message: "Username is not available" });
      return;
    }
    // Never trust the role sent by the browser: anything other than
    // FACULTY (e.g. "ADMIN" typed into a crafted request) becomes STUDENT.
    const role = SIGNUP_ROLES.includes(req.body.role) ? req.body.role : "STUDENT";
    const currentUser = await dao.createUser({ ...req.body, role });
    req.session["currentUser"] = currentUser;
    res.json(currentUser);
  };
  const signin = async (req, res) => {
    const { username, password } = req.body;
    const currentUser = await dao.findUserByCredentials(username, password);
    if (!currentUser) {
      res.status(401).json({ message: "Unable to login. Try again later." });
      return;
    }
    req.session["currentUser"] = currentUser;
    res.json(currentUser);
  };
  const signout = async (req, res) => {
    req.session.destroy();
    res.sendStatus(200);
  };
  const profile = async (req, res) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    res.json(currentUser);
  };
  const findAllUsers = async (req, res) => {
    const { role, name } = req.query;
    if (role) {
      const users = await dao.findUsersByRole(role);
      res.json(users);
      return;
    }
    if (name) {
      const users = await dao.findUsersByPartialName(name);
      res.json(users);
      return;
    }
    const users = await dao.findAllUsers();
    res.json(users);
  };
  const createUser = async (req, res) => {
    const user = await dao.createUser(req.body);
    res.json(user);
  };
  const findUserById = async (req, res) => {
    const user = await dao.findUserById(req.params.userId);
    res.json(user);
  };
  const updateUser = async (req, res) => {
    const { userId } = req.params;
    const currentUser = currentUserOf(req);
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    if (currentUser._id !== userId && !canManageUsers(currentUser)) {
      res.sendStatus(403);
      return;
    }
    // _id can never change. Role is read-only for everyone except an
    // ADMIN (who can change other people's roles from the People editor).
    const { _id, role, ...userUpdates } = req.body;
    if (role !== undefined && currentUser?.role === "ADMIN") {
      userUpdates.role = role;
    }
    await dao.updateUser(userId, userUpdates);
    if (currentUser && currentUser._id === userId) {
      req.session["currentUser"] = { ...currentUser, ...userUpdates };
    }
    // Respond with the updated session user (previously this sent back the
    // stale pre-update copy, so the Profile page reverted after Update).
    res.json(req.session["currentUser"] ?? null);
  };
  app.post("/api/users/signup", signup);
  app.post("/api/users/signin", signin);
  app.post("/api/users/signout", signout);
  app.get("/api/users/profile", profile);
  app.post("/api/users", createUser);
  app.get("/api/users", findAllUsers);
  app.get("/api/users/:userId", findUserById);
  app.put("/api/users/:userId", updateUser);
  app.delete("/api/users/:userId", async (req, res) => {
    const currentUser = currentUserOf(req);
    if (!canManageUsers(currentUser)) {
      res.sendStatus(currentUser ? 403 : 401);
      return;
    }
    const status = await dao.deleteUser(req.params.userId);
    res.json(status);
  });
}
