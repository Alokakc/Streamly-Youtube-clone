import express from "express";
import asyncHandler from "express-async-handler";
import dotenv from "dotenv";
import Video from "../models/Video.js";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import {
  addView,
  getByTag,
  getVideo,
  randomVideo,
  search,
  subVideo,
  trendVideo,
  updateVideo,
} from "../controllers/video.js";
import { validateToken } from "../middleware/validateJWTtoken.js";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

dotenv.config();

const awsAccessKeyId = process.env.AWS_ACCESS_KEY_ID;
const awsSecretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
const awsRegion = process.env.AWS_REGION;
const s3BucketName = process.env.S3_BUCKET_NAME;

const s3 = new S3Client({
  credentials: {
    accessKeyId: awsAccessKeyId,
    secretAccessKey: awsSecretAccessKey,
  },
  region: awsRegion,
});

const router = express.Router();

router.get("/stream/:id", async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ message: "Video not found" });

    const videoUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: s3BucketName,
        Key: video.videoKey,
      }),
      { expiresIn: 3600 }
    );

    res.status(200).json({
      ...video._doc,
      videoUrl,
    });
  } catch (err) {
    console.error("Stream error:", err);
    res.status(500).json({ error: "Could not generate video URL" });
  }
});

router.get("/thumbnail/:id", async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ message: "Video not found" });

    const imageUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: s3BucketName,
        Key: video.imageKey,
      }),
      { expiresIn: 3600 }
    );

    res.status(200).json({
      imgUrl: imageUrl,
    });
  } catch (err) {
    console.error("Thumbnail error:", err);
    res.status(500).json({ error: "Could not generate img URL" });
  }
});

router.post("/generate-presigned-urls", validateToken, async (req, res) => {
  try {
    const { videoName, imageName, videoType, imageType } = req.body;

    const videoKey = `videos/${uuidv4()}-${videoName}`;
    const imageKey = `thumbnails/${uuidv4()}-${imageName}`;

    const videoParams = {
      Bucket: s3BucketName,
      Key: videoKey,
      ContentType: videoType,
    };

    const imageParams = {
      Bucket: s3BucketName,
      Key: imageKey,
      ContentType: imageType,
    };

    const videoUrl = await getSignedUrl(s3, new PutObjectCommand(videoParams), {
      expiresIn: 300, // 5 minutes
    });

    const imageUrl = await getSignedUrl(s3, new PutObjectCommand(imageParams), {
      expiresIn: 300,
    });

    res.status(200).json({
      videoKey,
      imageKey,
      videoUrl,
      imageUrl,
    });
  } catch (err) {
    console.error("Error generating presigned URLs", err);
    res.status(500).json({ error: "Failed to generate presigned URLs" });
  }
});

router.post("/save", validateToken, async (req, res) => {
  try {
    const { title, desc, tags, videoKey, imageKey } = req.body;

    const newVideo = new Video({
      userId: req.user.id,
      title,
      desc,
      tags: tags.split(","),
      videoKey,
      imageKey,
    });

    await newVideo.save();

    res.status(201).json({ message: "Video metadata saved!", video: newVideo });
  } catch (err) {
    console.error("Error saving metadata:", err);
    res.status(500).json({ error: "Failed to save video metadata" });
  }
});

router.delete("/:id", validateToken, asyncHandler(async (req, res) => {
  const video = await Video.findById(req.params.id);
  if (!video) {
    res.status(404);
    throw new Error("Video not found");
  }

  if (req.user.id === video.userId) {
    // Delete files from S3
    const deleteParams = {
      Bucket: s3BucketName,
      Delete: {
        Objects: [
          { Key: video.videoKey }, // e.g. "videos/xyz.mp4"
          { Key: video.imageKey }, // e.g. "thumbnails/xyz.jpg"
        ],
        Quiet: false,
      },
    };

    try {
      await s3.deleteObjects(deleteParams).promise();
    } catch (err) {
      console.error("S3 Delete Error:", err.message);
      // optional: decide if you want to abort deletion or continue
    }

    if (req.user.id === video.userId) {
      await Video.findByIdAndDelete(req.params.id);
      res.status(200).json("Video deleted successfully!");
    } else {
      res.status(403);
      throw new Error("You can delete only your video!");
    }
  }
}));

router.put("/:id", validateToken, updateVideo);
router.get("/find/:id", getVideo);
router.post("/view/:id", addView);
router.get("/trend", trendVideo);
router.get("/random", randomVideo);
router.get("/sub", validateToken, subVideo);
router.get("/tags", getByTag);
router.get("/search", search);

export default router;
