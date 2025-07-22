import express from "express";
import {
  addComment,
  deleteComment,
  getComment,
} from "../controllers/comment.js";
import { validateToken } from "../middleware/validateJWTtoken.js";

const router = express.Router();

router.post("/", validateToken, addComment);
router.delete("/:id", validateToken, deleteComment);
router.get("/:videoId", getComment);

export default router;
