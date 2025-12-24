import { Router } from "express";
import { getAllCarBrands, getBrandCars} from "../../../controllers/brandControllers/brandController.js";

const routes = Router();

routes.get("/get-all-brands",getAllCarBrands);
routes.get("/get-brand-cars/:brandSlug",getBrandCars);

export default routes;