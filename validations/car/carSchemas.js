import joi from "joi";

const objectIdPattern = /^[0-9a-fA-F]{24}$/;

export const baseCarValidationSchema = {
  modelName: joi.string(),

  brandId: joi.string().pattern(objectIdPattern).messages({
    "string.pattern.base": "BrandId must be a valid ObjectId!",
    "string.base": "BrandId must be a string!",
  }),

  priceRange: joi.object({
    min: joi.number(),
    max: joi.number(),
  }),

  description: joi.string(),
  isElectric: joi.boolean(),
  launchDate: joi.date(),

  colours: joi.array().items(
    joi.object({
      name: joi.string(),
      img: joi.string().allow(""),
      primaryColorCode: joi.string(),
      type: joi.string(),
      secondaryColorCode: joi.string().allow(""),
    })
  ),

  carFaqs: joi.array().items(
    joi.object({
      question: joi.string(),
      answer: joi.string(),
    })
  ),

  mainImages: joi.array().items(joi.string()),
  interiorImages: joi.array().items(joi.string()),
  exteriorImages: joi.array().items(joi.string()),
};


export const addCarValidationSchema = joi.object(baseCarValidationSchema).fork(
  ["brandId"],
  (schema) => schema.required().messages({
    "any.required": "BrandId is required!"
  })
);

export const updateCarValidationSchema = joi.object(baseCarValidationSchema);
