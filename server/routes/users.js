import express from "express";
import { 
    deleteUser, 
    dislike, 
    getUser, 
    like, 
    subscribeUser, 
    unsubscribeUser, 
    updateUser 
} from "../controllers/user.js";
import { validateSession } from "../middleware/validateSession.js";

const router = express.Router();

// Update user
router.put("/:id", validateSession, updateUser);

// Delete User
router.delete("/:id", validateSession, deleteUser)

// Get a user
router.get("/find/:id", getUser)

// Subscribe a user
router.put("/sub/:id", validateSession, subscribeUser)

// Unsubscribe a user
router.put("/unsub/:id", validateSession, unsubscribeUser)

// Like a video
router.put("/like/:videoId", validateSession, like)

// Dislike a video
router.put("/dislike/:videoId", validateSession, dislike)

export default router; 