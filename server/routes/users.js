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
import { validateToken } from "../middleware/validateJWTtoken.js";

const router = express.Router();

// Update user
router.put("/:id", validateToken, updateUser);

// Delete User
router.delete("/:id", validateToken, deleteUser)

// Get a user
router.get("/find/:id", getUser)

// Subscribe a user
router.put("/sub/:id", validateToken, subscribeUser)

// Unsubscribe a user
router.put("/unsub/:id", validateToken, unsubscribeUser)

// Like a video
router.put("/like/:videoId", validateToken, like)

// Dislike a video
router.put("/dislike/:videoId", validateToken, dislike)

export default router; 