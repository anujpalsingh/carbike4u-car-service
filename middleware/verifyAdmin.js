import { ROLES } from "../constants/constants.js";
import { handleResponse } from "../utils/helpers.js";
import jwt from "jsonwebtoken";

export const verifyAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return handleResponse(res, 401, "Unauthorized!", false);
    }
    const token = authHeader.split(" ")[1];

    const decoded = await jwt.verify(token, process.env.JWT_SECRET);
    console.log("decoded -> ",decoded);
    if (decoded.role !== ROLES.ADMIN) {
      return handleResponse(
        res,
        403,
        "Only admin perform this action!",
        false
      );
    };
    
    req.user = decoded;
    req.user.token = token;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return handleResponse(
        res,
        401,
        "Token expired, please login again!",
        false
      );
    }
    console.log("Error while verifying Admin! ", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};