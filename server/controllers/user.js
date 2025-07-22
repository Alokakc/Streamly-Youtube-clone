import asyncHandler from "express-async-handler";
import User from "../models/User.js";
import Video from "../models/Video.js";

export const updateUser = asyncHandler(async(req, res) => {
    if(req.params.id === req.user.id) {
        const updatedUser = await User.findByIdAndUpdate(req.params.id, {
            $set: req.body
        }, {new: true}
    );
    delete updatedUser._doc.password;
        res.status(200).json(updatedUser);
    } else {
        res.status(403);
        throw new Error("You can update only your account");
    }
});

export const deleteUser = asyncHandler(async(req, res) => {
    if(req.params.id === req.user.id) {
        await User.findByIdAndDelete(req.params.id);
        res.status(200).json("User has been deleted");
    } else {
        res.status(403);
        throw new Error("You can delete only your account");
    }
});

export const getUser = asyncHandler(async(req, res) => {
    const user = await User.findById(req.params.id);
    res.status(200).json(user);
});

export const subscribeUser = asyncHandler(async(req, res) => {
    await User.findByIdAndUpdate(req.user.id, {
        $push: {subscribedUsers: req.params.id}
    });
    await User.findByIdAndUpdate(req.params.id, {
        $inc: {subscribers: 1}
    });
    res.status(200).json("Subscription successfull.");
});

export const unsubscribeUser = asyncHandler(async(req, res) => {
    await User.findByIdAndUpdate(req.user.id, {
        $pull: {subscribedUsers: req.params.id}
    });
    await User.findByIdAndUpdate(req.params.id, {
        $inc: {subscribers: -1}
    });
    res.status(200).json("Unsubscription successfull.");
});

export const like = asyncHandler(async(req, res) => {
    const userId = req.user.id;
    const videoId = req.params.videoId;
    await Video.findByIdAndUpdate(videoId, {
        $addToSet: {likes: userId},
        $pull: {dislikes: userId}    
    });
    res.status(200).json("The video has been liked");
});

export const dislike = asyncHandler(async(req, res) => {
    const userId = req.user.id;
    const videoId = req.params.videoId;
    await Video.findByIdAndUpdate(videoId, {
        $addToSet: {dislikes: userId},
        $pull: {likes: userId}    
    });
    res.status(200).json("The video has been disliked");
});
