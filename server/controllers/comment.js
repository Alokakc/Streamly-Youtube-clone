import asyncHandler from "express-async-handler";
import { prisma } from "../db/client.js";
import { toComment } from "../db/serialize.js";

export const addComment = asyncHandler(async (req, res) => {
  const desc = typeof req.body.desc === "string" ? req.body.desc.trim() : "";
  const videoId = String(req.body.videoId || "");

  if (!desc) {
    res.status(400);
    throw new Error("Comment text is required!");
  }
  if ((await prisma.video.count({ where: { id: videoId } })) === 0) {
    res.status(404);
    throw new Error("Video not found");
  }

  const savedComment = await prisma.comment.create({ data: { userId: req.user.id, videoId, desc } });
  res.status(201).json(toComment(savedComment));
});

// The comment's author or the owner of the video can delete a comment.
export const deleteComment = asyncHandler(async (req, res) => {
  const comment = await prisma.comment.findUnique({
    where: { id: req.params.id },
    include: { video: { select: { userId: true } } },
  });
  if (!comment) {
    res.status(404);
    throw new Error("Comment not found");
  }

  const isAuthor = req.user.id === comment.userId;
  const isVideoOwner = req.user.id === comment.video.userId;
  if (!isAuthor && !isVideoOwner) {
    res.status(403);
    throw new Error("You can delete only your comment");
  }

  await prisma.comment.delete({ where: { id: comment.id } });
  res.status(200).json("The comment has been deleted!");
});

export const getComment = asyncHandler(async (req, res) => {
  const comments = await prisma.comment.findMany({
    where: { videoId: req.params.videoId },
    orderBy: { createdAt: "desc" },
  });
  res.status(200).json(comments.map(toComment));
});
