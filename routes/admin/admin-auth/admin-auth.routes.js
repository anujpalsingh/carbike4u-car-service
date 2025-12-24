import { Router } from "express";
import { adminLoginController } from "../../../controllers/adminAuthControllers/adminAuthController.js";

const routes = Router();

routes.post("/admin-login",adminLoginController);

export default routes;