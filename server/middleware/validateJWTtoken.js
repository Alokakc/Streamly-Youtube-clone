import asyncHandler from "express-async-handler";
import jwt from "jsonwebtoken";

export const validateToken = asyncHandler(async (req, res, next) => {  
    const token = req.cookies.access_token;

    if(!token) {
        res.status(401);
        throw new Error("You are not authenticated");
    }

    jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, (err, decoded) => {       
        if(err) {
            res.status(403);
            throw new Error("Token is not valid"); 
        }
        req.user = decoded.user;
        next();
    });

});

