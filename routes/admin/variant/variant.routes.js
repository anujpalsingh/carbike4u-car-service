import express from "express";
// import CarVariant from "../../../models/carVariant/CarVariant.js";
import {
  addVariant,
  getVariant,
  updateVariant,
  deleteVariant,
  getCarVariantsByCarId,
} from "../../../controllers/carControllers/carVariantController.js";
const router = express.Router();
import {addVariantValidationSchema,updateVariantValidationSchema } from "../../../validations/variant/variantSchemas.js";
import { validateData } from "../../../utils/helpers.js";

router.post('/add',validateData(addVariantValidationSchema),addVariant);
router.get('/get/:variantId',getVariant);
router.put('/update/:variantId',validateData(updateVariantValidationSchema),updateVariant);
router.delete('/delete/:variantId',deleteVariant);

router.get('/get-car-variants/:carId',getCarVariantsByCarId);
export default router;
