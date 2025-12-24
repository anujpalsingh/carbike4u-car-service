import express from 'express';
import {addCar,deleteCarWithId,updateCarWithId,getCarById,getAllCars} from '../../../controllers/carControllers/dealerCarController.js';
const router = express.Router();

router.post('/add-car',addCar);
router.post('/delete-car/:id',deleteCarWithId);
router.put('/update-car/:id',updateCarWithId);
router.get('/get-car-by-id/:id',getCarById);
router.get('/get-all-cars',getAllCars);

export default router;