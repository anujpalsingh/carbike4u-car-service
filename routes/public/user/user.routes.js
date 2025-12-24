import { Router } from "express";
import { registerUser, sendOtp, verifyOtp } from "../../../controllers/userControllers/userController.js";

const routes = Router();

routes.post("/send-otp",sendOtp);
routes.post("/verify-otp",verifyOtp);

// OLD
routes.post("/register",registerUser);
export default routes;