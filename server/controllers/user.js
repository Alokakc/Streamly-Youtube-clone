import asyncHandler from "express-async-handler";
import bcrypt from "bcrypt";
import { prisma } from "../db/client.js";
import { publicUserSelect, toPublicUser, toUser, userInclude } from "../db/serialize.js";

// Only these fields may be changed by the user themselves.
// (subscribers, subscriptions, email and fromGoogle are managed by the server.)
export const updateUser = asyncHandler(async (req, res) => {
  if (req.params.id !== req.user.id) {
    res.status(403);
    throw new Error("You can update only your account");
  }

  const data = {};
  if (typeof req.body.name === "string" && req.body.name.trim()) {
    data.name = req.body.name.trim();
  }
  if (typeof req.body.img === "string") {
    data.img = req.body.img;
  }
  if (req.body.password) {
    if (String(req.body.password).length < 6) {
      res.status(400);
      throw new Error("Password must be at least 6 characters");
    }
    data.password = await bcrypt.hash(String(req.body.password), 12);
  }

  const updatedUser = await prisma.user.update({
    where: { id: req.params.id },
    data,
    include: userInclude,
  });
  res.status(200).json(toUser(updatedUser));
});

// Deleting an account also deletes its videos, comments, reactions and
// subscriptions (foreign keys with ON DELETE CASCADE).
export const deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id !== req.user.id) {
    res.status(403);
    throw new Error("You can delete only your account");
  }
  await prisma.user.delete({ where: { id: req.params.id } });
  res.status(200).json("User has been deleted");
});

// Public profile: no email, password hash or subscription list.
export const getUser = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.params.id }, select: publicUserSelect });
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  res.status(200).json(toPublicUser(user));
});

export const subscribeUser = asyncHandler(async (req, res) => {
  const channelId = req.params.id;
  if (channelId === req.user.id) {
    res.status(400);
    throw new Error("You can't subscribe to yourself");
  }
  if ((await prisma.user.count({ where: { id: channelId } })) === 0) {
    res.status(404);
    throw new Error("Channel not found");
  }

  // Idempotent: subscribing twice keeps one row (primary key on both ids).
  await prisma.subscription.createMany({
    data: [{ subscriberId: req.user.id, channelId }],
    skipDuplicates: true,
  });
  res.status(200).json("Subscription successful.");
});

export const unsubscribeUser = asyncHandler(async (req, res) => {
  await prisma.subscription.deleteMany({
    where: { subscriberId: req.user.id, channelId: req.params.id },
  });
  res.status(200).json("Unsubscription successful.");
});

// Like / dislike: one reaction per user and video, so liking replaces a
// dislike. Returns the video's updated lists so the client can stay in sync.
const react = (type) =>
  asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const videoId = req.params.videoId;
    if ((await prisma.video.count({ where: { id: videoId } })) === 0) {
      res.status(404);
      throw new Error("Video not found");
    }

    await prisma.reaction.upsert({
      where: { userId_videoId: { userId, videoId } },
      create: { userId, videoId, type },
      update: { type },
    });

    const reactions = await prisma.reaction.findMany({ where: { videoId }, select: { userId: true, type: true } });
    res.status(200).json({
      likes: reactions.filter((r) => r.type === "LIKE").map((r) => r.userId),
      dislikes: reactions.filter((r) => r.type === "DISLIKE").map((r) => r.userId),
    });
  });

export const like = react("LIKE");
export const dislike = react("DISLIKE");
