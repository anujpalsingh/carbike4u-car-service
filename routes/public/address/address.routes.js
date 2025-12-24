import { Router } from "express";
import { createAddress, deleteAddress, getAddressById, getUserAddresses, updateAddress } from "../../../controllers/addressControllers/addressController.js";

const routes = Router();

routes.post("/add-new-address",createAddress);
routes.put("/update-address",updateAddress);
routes.get("/get-user-addresses",getUserAddresses);
routes.get("/get-address/:id",getAddressById);
routes.delete("/delete-address",deleteAddress);

export default routes;