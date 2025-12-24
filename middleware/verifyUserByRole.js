import { handleResponse } from "../utils/helpers.js";
import { allowedRolesForDealer } from "../constants/constants.js";

export const verifyUserByRole = (req, res, next) => {
  const user = req.user;
  if (!req.user) {
    return handleResponse(res, 401, "Unauthorized access", false);
  }
  if (!allowedRolesForDealer.includes(user.role)) {
    return handleResponse(
      res,
      403,
      "You are not authorized to access this route!",
      false
    );
  }
  next();
};
