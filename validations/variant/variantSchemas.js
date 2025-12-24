import joi from "joi";

const objectIdPattern = /^[0-9a-fA-F]{24}$/;

const baseVariantSchema = {
  modelId: joi.string().pattern(objectIdPattern).messages({
    "string.pattern.base": "modelId must be a valid ObjectId!",
  }),

  brandId: joi.string().pattern(objectIdPattern).messages({
    "string.pattern.base": "brandId must be a valid ObjectId!",
  }),

  name: joi.string().required(),
  price: joi.number(),

  mainImages: joi.array().items(joi.string()),
  interiorImages: joi.array().items(joi.string()),
  exteriorImages: joi.array().items(joi.string()),

  launchDate: joi.date(),

  colours: joi.array().items(
    joi.object({
      name: joi.string(),
      img: joi.string(),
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

  safetyFeatures: joi.array().items(joi.string()),

  keySpecifications: joi.object({
    engine: joi.string().allow(""), 
    engineDisplacement: joi.number().allow(null), 
    cylinders: joi.string().allow(""), 
    fuelType: joi.string().allow(""), 
    maxPower: joi.number().allow(null), 
    maxTorque: joi.number().allow(null), 
    transmission: joi.string().allow(""), 
    driveType: joi.string().allow(""), 
    seatingCapacity: joi.number().allow(null), 
    bootSpace: joi.string().allow(""), 
    length: joi.number().allow(null), 
    width: joi.number().allow(null), 
    height: joi.number().allow(null), 
    wheelbase: joi.number().allow(null), 
    bodyType: joi.string().allow(""), 
    mileage: joi.number().allow(null),
    groundClearance: joi.number().allow(null), 
  }),
  isSpecialEdition: joi.boolean(),

  evDetails: joi.object({
    motorType: joi.string().allow(""),
    fastCharging: joi.boolean(),
    chargingTimeFast: joi.string().allow(""),
    chargingPortType: joi.string().allow(""),
    batteryCapacity: joi.string().allow(""),
    range: joi.string().allow(""),
    chargingTime: joi.string().allow(""),
    batteryType: joi.string().allow(""),
    chargingTimeAC: joi.number().allow(null),
    chargingPowerAC:joi.number().allow(null),
    socACfrom:joi.number().allow(null),
    socACto:joi.number().allow(null),
    chargingTimeDC: joi.number().allow(null),
    chargingPowerDC:joi.number().allow(null),
    socDCfrom:joi.number().allow(null),
    socDCto:joi.number().allow(null),
  }),

  fuelEconomy: joi.object({
    city: joi.string().allow(""),
    highway: joi.string().allow(""),
  }),

  description: joi.string().allow(""),
};

export const addVariantValidationSchema = joi
  .object(baseVariantSchema)
  .fork(["modelId", "brandId"], (schema) => schema.required());

export const updateVariantValidationSchema = joi.object(baseVariantSchema);
