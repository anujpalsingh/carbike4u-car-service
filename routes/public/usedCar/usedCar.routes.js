import express from "express";
import {userAddCar,deleteCar,updateCar,getCar,filterdCars} from '../../../controllers/carControllers/userCarController.js';
const router = express.Router();

router.post('/add-car',userAddCar); 
router.delete('/delete-car/:id',deleteCar);
router.put('/update-car/:id',updateCar);
router.get('/get-car/',getCar); // add the verifyMiddleware here.

router.get('/filtered-cars',filterdCars);  //filtered cars by price.

export default router;