import asyncHandler from "express-async-handler";
import Video from "../models/Video.js";
import User from "../models/User.js";
import express from "express";

export const updateVideo = asyncHandler(async (req, res) => {
  const video = await Video.findById(req.params.id);
  if (!video) {
    res.status(404);
    throw new Error("Video not found");
  }
  if (req.user.id === video.userId) {     
    const updatedVideo = await Video.findByIdAndUpdate(
      req.params.id,
      {
        $set: req.body,
      },
      { new: true }
    );
    res.status(200).json(updatedVideo);
  } else {
    res.status(403);
    throw new Error("You can update only your video!");
  }
});

export const getVideo = asyncHandler(async (req, res) => {
  const video = await Video.findById(req.params.id);
  if (!video) {
    res.status(404);
    throw new Error("Video not found");
  }
  res.status(200).json(video);
});

export const addView = asyncHandler(async (req, res) => {
  await Video.findByIdAndUpdate(req.params.id, {
    $inc: { views: 1 },
  });
  res.status(200).json("The view has been increased");
});

export const randomVideo = asyncHandler(async (req, res) => {
  const videos = await Video.aggregate([{ $sample: { size: 40 } }]);
  res.status(200).json(videos);
});

export const trendVideo = asyncHandler(async (req, res) => {
  const videos = await Video.find().sort({ views: -1 });
  res.status(200).json(videos);
});

export const subVideo = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  const subscribedUsers = user.subscribedUsers;

  const list = await Promise.all(
    subscribedUsers.map((channelId) => {
      return Video.find({ userId: channelId });
    })
  );
  res.status(200).json(list.flat().sort((a, b) => b.createdAt - a.createdAt));
});

export const getByTag = asyncHandler(async (req, res) => {
  const tags = req.query.tags.split(",");
  const videos = await Video.find({ tags: { $in: tags } }).limit(20);
  res.status(200).json(videos);
});

export const search = asyncHandler(async (req, res) => {
  const query = req.query.q;
  const videos = await Video.find({
    title: { $regex: query, $options: "i" },
  }).limit(40);
  res.status(200).json(videos);
});
