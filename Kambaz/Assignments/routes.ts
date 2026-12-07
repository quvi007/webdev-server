import AssignmentsDao from "./dao";
import { requireFaculty } from "../auth";

export default function AssignmentRoutes(app) {
  const dao = AssignmentsDao();
  const findAssignmentsForCourse = async (req, res) => {
    const assignments = await dao.findAssignmentsForCourse(req.params.courseId);
    res.json(assignments);
  };
  const createAssignmentForCourse = async (req, res) => {
    const created = await dao.createAssignment({
      ...req.body,
      course: req.params.courseId,
    });
    res.json(created);
  };
  const updateAssignment = async (req, res) => {
    const updated = await dao.updateAssignment(
      req.params.assignmentId,
      req.body,
    );
    res.json(updated);
  };
  const deleteAssignment = async (req, res) => {
    const status = await dao.deleteAssignment(req.params.assignmentId);
    res.send(status);
  };
  app.get("/api/courses/:courseId/assignments", findAssignmentsForCourse);
  app.post("/api/courses/:courseId/assignments", requireFaculty, createAssignmentForCourse);
  app.put("/api/assignments/:assignmentId", requireFaculty, updateAssignment);
  app.delete("/api/assignments/:assignmentId", requireFaculty, deleteAssignment);
}
