import asyncHandler from "express-async-handler";
import Comment from "../models/Comment.js";
import Video from "../models/Video.js";

export const addComment = asyncHandler(async (req, res) => {
  const desc = typeof req.body.desc === "string" ? req.body.desc.trim() : "";
  const { videoId } = req.body;

  if (!desc) {
    res.status(400);
    throw new Error("Comment text is required!");
  }
  if (!(await Video.exists({ _id: videoId }))) {
    res.status(404);
    throw new Error("Video not found");
  }

  const savedComment = await Comment.create({ userId: req.user.id, videoId, desc });
  res.status(201).json(savedComment);
});

// The comment's author or the owner of the video can delete a comment.
export const deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    res.status(404);
    throw new Error("Comment not found");
  }

  const video = await Video.findById(comment.videoId);
  const isAuthor = req.user.id === comment.userId;
  const isVideoOwner = video && req.user.id === video.userId;

  if (!isAuthor && !isVideoOwner) {
    res.status(403);
    throw new Error("You can delete only your comment");
  }

  await comment.deleteOne();
  res.status(200).json("The comment has been deleted!");
});

export const getComment = asyncHandler(async (req, res) => {
  const comments = await Comment.find({ videoId: req.params.videoId }).sort({
    createdAt: -1,
  });
  res.status(200).json(comments);
});
