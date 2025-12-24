import { Router } from "express";
import { addCarBrands, deleteCarBrand, getAllCarBrands, getBrandCars, getCarsByBrandId, updateCarBrand } from "../../../controllers/brandControllers/brandController.js";
import { brandValidationSchema, updateBrandValidationSchema } from "../../../validations/brands/brandSchemas.js";
import { validateData } from "../../../utils/helpers.js";
// import { uploadBrandIcon } from "../../../middleware/multer.js";

const routes = Router();

routes.post("/add-car-brand",validateData(brandValidationSchema),addCarBrands);
routes.get("/get-all-brands",getAllCarBrands);
routes.put("/update-car-brand/:id",validateData(updateBrandValidationSchema),updateCarBrand);
routes.delete("/delete-car-brand/:id",deleteCarBrand);

routes.get("/get-brand-car-model/:brandId",getCarsByBrandId);
routes.get("/get-brand/slug/car-models/:brandSlug",getBrandCars);


export default routes;