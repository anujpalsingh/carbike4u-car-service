import { Router } from "express";
import {
  getAllCars,
  getSingleCar,
  createNewCar,
  updateCarById,
  deleteCarById,
} from "../../../controllers/carControllers/carController.js";
const routes = Router();

import { uploadCarImages } from "../../../middleware/multer.js";
import { addCarValidationSchema,updateCarValidationSchema } from "../../../validations/car/carSchemas.js";
import { validateData } from "../../../utils/helpers.js";

routes.post("/add-car",validateData(addCarValidationSchema), uploadCarImages.any(), createNewCar);
routes.get("/get-cars-list", getAllCars);
routes.get("/get-car/:slugOrId", getSingleCar);
routes.put("/update-car/:id",validateData(updateCarValidationSchema), uploadCarImages.any(), updateCarById);
routes.delete("/delete-car/:id", deleteCarById);

export default routes;
