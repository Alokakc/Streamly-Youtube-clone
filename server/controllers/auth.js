import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "../models/User.js";
import asyncHandler from "express-async-handler";
import jwt from "jsonwebtoken";

// @desc Register user
// @route POST /api/auth/signup
// @access public
export const signup = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  // Checking for missing parameter
  if (!name || !email || !password) {
    res.status(400);
    throw new Error("All fields are mandatory!");
  }

  // Checking if the user already exist or not
  const userAlreadyExist =
    (await User.findOne({ name })) || (await User.findOne({ email }));
  if (userAlreadyExist) {
    res.status(400);
    throw new Error("User already registered!");
  }

  // Hashing the password
  const hashedPassword = await bcrypt.hash(password, 12);

  // Creatintg a new user
  const user = await User.create({
    name,
    email,
    password: hashedPassword,
  });
  console.log("user created successfully");
  res.status(201).json(user);
});

// @desc Login user
// @route POST /api/auth/signin
// @access public
export const signin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Checking for missing parameter
  if (!email || !password) {
    res.status(400);
    throw new Error("All fields are mandatory!");
  }

  // Checking if the user already exist or not
  const user = await User.findOne({ email });
  if (!user) {
    res.status(404);
    throw new Error("User not registered!");     
  }

  // Checking the password
  const isPasswordCorrect = await bcrypt.compare(password, user.password);

  if (isPasswordCorrect) {
    const accessToken = jwt.sign(
      {
        user: {
          name: user.name,
          email: user.email,
          id: user._id,
        },
      },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "24h" }
    );

    // const {password, ...otherDetails} = user._doc;
    delete user._doc.password;

    res
      .cookie("access_token", accessToken, {
        httpOnly: true,
      })
      .status(200)
      .json(user);
  } else {
    res.status(400);
    throw new Error("Wrong signin details");
  }
});

export const googleAuth = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const accessToken = jwt.sign(
      {
        user: {
          name: user.name,
          email: user.email,
          id: user._id,
        },
      },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "2h" }
    );
    
    res
      .cookie("access_token", accessToken, {
        httpOnly: true,
      })
      .status(200)
      .json(user._doc);
  } else {
    const newUser = new User({
      ...req.body,
      fromGoogle:true
    });
    const savedUser = await newUser.save();
    const accessToken = jwt.sign(
      {
        user: {
          name: savedUser.name,
          email: savedUser.email,
          id: savedUser._id,
        },
      },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "2h" }
    );
    
    res
      .cookie("access_token", accessToken, {
        httpOnly: true,
      })
      .status(200)
      .json(savedUser._doc);
  }
});
