import express from "express";
import {
  addView,
  deleteVideo,
  generatePresignedUrls,
  getByTag,
  getThumbnail,
  getVideo,
  randomVideo,
  saveVideo,
  search,
  streamVideo,
  subVideo,
  trendVideo,
  updateVideo,
  userVideos,
} from "../controllers/video.js";
import { validateSession } from "../middleware/validateSession.js";

const router = express.Router();

// Feeds
router.get("/random", randomVideo);
router.get("/trend", trendVideo);
router.get("/sub", validateSession, subVideo);
router.get("/tags", getByTag);
router.get("/search", search);
router.get("/user/:userId", userVideos);

// One video
router.get("/find/:id", getVideo);
router.get("/stream/:id", streamVideo);
router.get("/thumbnail/:id", getThumbnail);
router.post("/view/:id", addView);

// Upload: get S3 upload URLs, upload from the browser, then save details
router.post("/generate-presigned-urls", validateSession, generatePresignedUrls);
router.post("/save", validateSession, saveVideo);

// Owner only
router.put("/:id", validateSession, updateVideo);
router.delete("/:id", validateSession, deleteVideo);

export default router;
