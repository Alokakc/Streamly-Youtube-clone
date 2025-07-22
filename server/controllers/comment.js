import asyncHandler from "express-async-handler";
import Comment from "../models/Comment.js";
import Video from "../models/Video.js";

export const addComment = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { desc, videoId } = req.body;

  if (!desc) {
    res.status(400);
    throw new Error("Description is required!");
  }

  const newComment = new Comment({
    userId,
    videoId,
    desc,
  });

  const savedComment = await newComment.save();

  res.status(201).json(savedComment);
});

export const deleteComment = asyncHandler(async (req, res) => {
    const comment = await Comment.findById(req.params.id);
    const video = await Video.findById(req.params.id);

    if(req.user.id === comment.userId || req.user.id === video.userId) {
        await Comment.findByIdAndDelete(req.params.id);
        res.status(200).json("The comment has been deleted!");
    } else {
        res.status(403);
        throw new Error("You can delete only your comment");
    }
});

export const getComment = asyncHandler(async (req, res) => {
    const comments = await Comment.find({videoId:req.params.videoId});
    res.status(200).json(comments);
});
