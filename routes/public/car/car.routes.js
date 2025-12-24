import { Router } from "express";
import {
  getAllCars,
  getSingleCar,
  compareCars,
  offersOnCars,
  filterCars,
  newlyLaunchedCars,
  upcomingCars,
  searchSuggestion,
  mostSearchedCars,
} from "../../../controllers/carControllers/carController.js";

const routes = Router();

routes.get("/get-cars", getAllCars);
routes.get("/get-car/:slugOrId", getSingleCar);
routes.get("/compare-cars/:carSlugs", compareCars);
routes.get("/offers-on-cars", offersOnCars);
routes.get("/filter-cars", filterCars);
routes.get("/upcoming-cars", upcomingCars);
routes.get("/newly-launched", newlyLaunchedCars);
routes.get("/most-searched-cars", mostSearchedCars);

// routes.post("/sell-used-car",);
// routes.get("/get-used-car",);

routes.get("/search-suggestion", searchSuggestion);
export default routes;
