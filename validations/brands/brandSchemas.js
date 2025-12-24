import joi from "joi";

export const brandValidationSchema = joi.object({
  brandName:joi.string().required("Brand Name is required"),
  brandIcon:joi.string().required("Brand icon is required"),
});

export const updateBrandValidationSchema = joi.object({
  brandName:joi.string(),
  brandIcon:joi.string(),
});