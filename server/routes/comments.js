import express from "express";
import {
  addComment,
  deleteComment,
  getComment,
} from "../controllers/comment.js";
import { validateSession } from "../middleware/validateSession.js";

const router = express.Router();

router.post("/", validateSession, addComment);
router.delete("/:id", validateSession, deleteComment);
router.get("/:videoId", getComment);

export default router;
