import jwt from "jsonwebtoken";
import { handleResponse } from "../utils/helpers.js";
import { Users } from "../models/userModel/UserModel.js";

export const verifyUser = async (req, res, next) => {
  const token = req.headers.authorization;
  if (token) {
    await jwt.verify(token, process.env.JWT_SECRET, async (err, user) => {
      if (err) return handleResponse(res, 403, "token is not valid", false);

      const userData = await Users.findById(user._id);
      if (!userData || user.token !== token) {
        return handleResponse(res, 401, "Invalid or expired token", false);
      }
      req.user = userData;
      next();
    });
  } else {
    return handleResponse(res, 401, "you are not authenticated", false);
  }
};
