import asyncHandler from "express-async-handler";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import User from "../models/User.js";
import Video from "../models/Video.js";
import { PUBLIC_USER_FIELDS } from "../utils/helpers.js";

// Only these fields may be changed by the user themselves.
// (subscribers, subscribedUsers, email and fromGoogle are managed by the server.)
export const updateUser = asyncHandler(async (req, res) => {
  if (req.params.id !== req.user.id) {
    res.status(403);
    throw new Error("You can update only your account");
  }

  const updates = {};
  if (typeof req.body.name === "string" && req.body.name.trim()) {
    updates.name = req.body.name.trim();
  }
  if (typeof req.body.img === "string") {
    updates.img = req.body.img;
  }
  if (req.body.password) {
    if (String(req.body.password).length < 6) {
      res.status(400);
      throw new Error("Password must be at least 6 characters");
    }
    updates.password = await bcrypt.hash(String(req.body.password), 12);
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  );
  res.status(200).json(updatedUser);
});

export const deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id !== req.user.id) {
    res.status(403);
    throw new Error("You can delete only your account");
  }
  await User.findByIdAndDelete(req.params.id);
  res.status(200).json("User has been deleted");
});

// Public profile: no email, password hash or subscription list.
export const getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select(PUBLIC_USER_FIELDS);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  res.status(200).json(user);
});

export const subscribeUser = asyncHandler(async (req, res) => {
  const channelId = req.params.id;
  if (channelId === req.user.id) {
    res.status(400);
    throw new Error("You can't subscribe to yourself");
  }
  if (!mongoose.isValidObjectId(channelId) || !(await User.exists({ _id: channelId }))) {
    res.status(404);
    throw new Error("Channel not found");
  }

  // $addToSet makes this idempotent; only count the subscriber if it was new.
  const result = await User.updateOne(
    { _id: req.user.id },
    { $addToSet: { subscribedUsers: channelId } }
  );
  if (result.modifiedCount > 0) {
    await User.updateOne({ _id: channelId }, { $inc: { subscribers: 1 } });
  }
  res.status(200).json("Subscription successful.");
});

export const unsubscribeUser = asyncHandler(async (req, res) => {
  const channelId = req.params.id;
  const result = await User.updateOne(
    { _id: req.user.id },
    { $pull: { subscribedUsers: channelId } }
  );
  if (result.modifiedCount > 0 && mongoose.isValidObjectId(channelId)) {
    await User.updateOne(
      { _id: channelId, subscribers: { $gt: 0 } },
      { $inc: { subscribers: -1 } }
    );
  }
  res.status(200).json("Unsubscription successful.");
});

// Like / dislike return the video's updated lists so the client can stay in sync.
const react = (add, remove) =>
  asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const video = await Video.findByIdAndUpdate(
      req.params.videoId,
      { $addToSet: { [add]: userId }, $pull: { [remove]: userId } },
      { returnDocument: "after" }
    );
    if (!video) {
      res.status(404);
      throw new Error("Video not found");
    }
    res.status(200).json({ likes: video.likes, dislikes: video.dislikes });
  });

export const like = react("likes", "dislikes");
export const dislike = react("dislikes", "likes");
