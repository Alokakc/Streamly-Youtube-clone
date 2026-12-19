import asyncHandler from "express-async-handler";
import { randomUUID } from "node:crypto";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import Video from "../models/Video.js";
import User from "../models/User.js";
import Comment from "../models/Comment.js";
import { s3, s3BucketName } from "../utils/s3.js";
import { escapeRegex, normalizeTags, sanitizeFileName } from "../utils/helpers.js";

const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const PAGE_SIZE = 40;

const findVideoOr404 = async (id, res) => {
  const video = await Video.findById(id);
  if (!video) {
    res.status(404);
    throw new Error("Video not found");
  }
  return video;
};

const signedGetUrl = (key) =>
  getSignedUrl(s3, new GetObjectCommand({ Bucket: s3BucketName, Key: key }), {
    expiresIn: 3600,
  });

// ---------- Reading ----------

// Video document plus a 1-hour signed URL for the video file.
export const streamVideo = asyncHandler(async (req, res) => {
  const video = await findVideoOr404(req.params.id, res);
  const videoUrl = await signedGetUrl(video.videoKey);
  res.status(200).json({ ...video.toObject(), videoUrl });
});

export const getThumbnail = asyncHandler(async (req, res) => {
  const video = await findVideoOr404(req.params.id, res);
  const imgUrl = await signedGetUrl(video.imageKey);
  res.status(200).json({ imgUrl });
});

export const getVideo = asyncHandler(async (req, res) => {
  const video = await findVideoOr404(req.params.id, res);
  res.status(200).json(video);
});

export const addView = asyncHandler(async (req, res) => {
  const video = await Video.findByIdAndUpdate(
    req.params.id,
    { $inc: { views: 1 } },
    { returnDocument: "after" }
  );
  if (!video) {
    res.status(404);
    throw new Error("Video not found");
  }
  res.status(200).json({ views: video.views });
});

export const randomVideo = asyncHandler(async (req, res) => {
  const videos = await Video.aggregate([{ $sample: { size: PAGE_SIZE } }]);
  res.status(200).json(videos);
});

export const trendVideo = asyncHandler(async (req, res) => {
  const videos = await Video.find().sort({ views: -1 }).limit(PAGE_SIZE);
  res.status(200).json(videos);
});

export const subVideo = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  const videos = await Video.find({ userId: { $in: user.subscribedUsers } })
    .sort({ createdAt: -1 })
    .limit(PAGE_SIZE);
  res.status(200).json(videos);
});

// Videos uploaded by one channel (used for the Library page).
export const userVideos = asyncHandler(async (req, res) => {
  const videos = await Video.find({ userId: req.params.userId }).sort({ createdAt: -1 });
  res.status(200).json(videos);
});

export const getByTag = asyncHandler(async (req, res) => {
  const tags = normalizeTags(req.query.tags);
  if (tags.length === 0) return res.status(200).json([]);
  const videos = await Video.find({ tags: { $in: tags } }).limit(20);
  res.status(200).json(videos);
});

export const search = asyncHandler(async (req, res) => {
  const query = String(req.query.q || "").trim();
  if (!query) return res.status(200).json([]);
  const videos = await Video.find({
    title: { $regex: escapeRegex(query), $options: "i" },
  }).limit(PAGE_SIZE);
  res.status(200).json(videos);
});

// ---------- Uploading ----------

// Step 1: the client asks for short-lived S3 upload URLs.
export const generatePresignedUrls = asyncHandler(async (req, res) => {
  const { videoName, imageName, videoType, imageType, videoSize, imageSize } = req.body;

  if (!String(videoType || "").startsWith("video/")) {
    res.status(400);
    throw new Error("Please choose a video file");
  }
  if (!String(imageType || "").startsWith("image/")) {
    res.status(400);
    throw new Error("Please choose an image file for the thumbnail");
  }
  if (!(Number(videoSize) > 0) || Number(videoSize) > MAX_VIDEO_BYTES) {
    res.status(400);
    throw new Error("Videos must be smaller than 500 MB");
  }
  if (!(Number(imageSize) > 0) || Number(imageSize) > MAX_IMAGE_BYTES) {
    res.status(400);
    throw new Error("Thumbnails must be smaller than 5 MB");
  }

  // Keys include the uploader's id so /save can check the files belong to them.
  const videoKey = `videos/${req.user.id}/${randomUUID()}-${sanitizeFileName(videoName)}`;
  const imageKey = `thumbnails/${req.user.id}/${randomUUID()}-${sanitizeFileName(imageName)}`;

  const [videoUrl, imageUrl] = await Promise.all([
    getSignedUrl(
      s3,
      new PutObjectCommand({ Bucket: s3BucketName, Key: videoKey, ContentType: videoType }),
      { expiresIn: 300 }
    ),
    getSignedUrl(
      s3,
      new PutObjectCommand({ Bucket: s3BucketName, Key: imageKey, ContentType: imageType }),
      { expiresIn: 300 }
    ),
  ]);

  res.status(200).json({ videoKey, imageKey, videoUrl, imageUrl });
});

// Step 3: after uploading to S3, the client saves the video's details.
export const saveVideo = asyncHandler(async (req, res) => {
  const title = String(req.body.title || "").trim();
  const desc = String(req.body.desc || "").trim();
  const { videoKey, imageKey } = req.body;

  if (!title || !desc) {
    res.status(400);
    throw new Error("Title and description are required");
  }
  if (
    !String(videoKey || "").startsWith(`videos/${req.user.id}/`) ||
    !String(imageKey || "").startsWith(`thumbnails/${req.user.id}/`)
  ) {
    res.status(400);
    throw new Error("Invalid upload keys");
  }

  const video = await Video.create({
    userId: req.user.id,
    title,
    desc,
    tags: normalizeTags(req.body.tags),
    videoKey,
    imageKey,
  });

  res.status(201).json({ message: "Video metadata saved!", video });
});

// ---------- Changing ----------

export const updateVideo = asyncHandler(async (req, res) => {
  const video = await findVideoOr404(req.params.id, res);
  if (req.user.id !== video.userId) {
    res.status(403);
    throw new Error("You can update only your video!");
  }

  // Views, likes, owner and file keys can't be changed by the client.
  if (typeof req.body.title === "string" && req.body.title.trim()) {
    video.title = req.body.title.trim();
  }
  if (typeof req.body.desc === "string" && req.body.desc.trim()) {
    video.desc = req.body.desc.trim();
  }
  if (req.body.tags !== undefined) {
    video.tags = normalizeTags(req.body.tags);
  }

  await video.save();
  res.status(200).json(video);
});

export const deleteVideo = asyncHandler(async (req, res) => {
  const video = await findVideoOr404(req.params.id, res);
  if (req.user.id !== video.userId) {
    res.status(403);
    throw new Error("You can delete only your video!");
  }

  try {
    await s3.send(
      new DeleteObjectsCommand({
        Bucket: s3BucketName,
        Delete: {
          Objects: [{ Key: video.videoKey }, { Key: video.imageKey }],
          Quiet: true,
        },
      })
    );
  } catch (err) {
    // The video is still removed from the site; the files can be cleaned up later.
    console.error("S3 delete error:", err.message);
  }

  await Promise.all([video.deleteOne(), Comment.deleteMany({ videoId: video.id })]);
  res.status(200).json("Video deleted successfully!");
});
