import { Router } from "express";
import brandRoutes from "../admin/brand/brand.routes.js";
import carRoutes from "./car/car.routes.js";
import authRoutes from "./admin-auth/admin-auth.routes.js";
import dealerRoutes from "./dealer/dealer.routes.js";
import imageUploadRoutes from "./uploadImage/imageUpload.js";
import variantRoutes from "./variant/variant.routes.js";
import { verifyAdmin } from "../../middleware/verifyAdmin.js";

const adminRoutes = Router();

adminRoutes.use("/cars", carRoutes);
adminRoutes.use("/brands", verifyAdmin, brandRoutes);
adminRoutes.use("/auth", verifyAdmin, authRoutes);
adminRoutes.use("/dealer", verifyAdmin, dealerRoutes);
adminRoutes.use("/uploads", verifyAdmin, imageUploadRoutes);
adminRoutes.use("/variant", verifyAdmin, variantRoutes);

export default adminRoutes;
