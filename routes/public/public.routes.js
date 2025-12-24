import { Router } from "express";
import carRoutes from "./car/car.routes.js";
import userRoutes from "./user/user.routes.js";
import addressRoutes from "./address/address.routes.js";
import usedCarRoutes from "./usedCar/usedCar.routes.js";
import brandRoutes from "./brand/brand.routes.js";

const publicRouter = Router();

publicRouter.use("/cars", carRoutes);
publicRouter.use("/user", userRoutes);
publicRouter.use("/address", addressRoutes);
publicRouter.use("/used-car", usedCarRoutes);
publicRouter.use("/brands", brandRoutes);

export default publicRouter;
