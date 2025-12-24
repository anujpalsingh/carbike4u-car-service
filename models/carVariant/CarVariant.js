import mongoose from "mongoose";

const variantSchema = new mongoose.Schema({
  modelId: { type: mongoose.Schema.Types.ObjectId, ref: "Car" },
  brandId:{type:mongoose.Schema.Types.ObjectId,ref:"Brand"},
  name: { type: String, required: true },
  slug: { type: String, required:true }, // For SEO URLs like carName-variantName
  price: { type: Number, required: true },
  //carImages
  interiorImages: { type: [String], default: [] },
  exteriorImages: { type: [String], default: [] },
  mainImages: { type: [String], default: [] },
  colours: {
    type: [
      {
        name: { type: String },
        img: { type: String },
        primaryColorCode: { type: String, default: "" },
        type: { type: String, default: "" },
        secondaryColorCode: { type: String, default: "" }, // put only if the color is dualTone
      },
    ],
    default: [],
  },

  safetyFeatures: { type: [String], default: [] },
  keySpecifications: {
    engine: { type: String, default: "" },
    engineDisplacement:{type:Number, default: null },
    cylinders: { type: String, default: "" },
    fuelType: { type: String, default: "" },
    maxPower: { type: Number, default: null },
    maxTorque: { type: Number, default: null },
    transmission: { type: String, default: "" },
    driveType: { type: String, default: "" },
    seatingCapacity: { type: Number, default: null },
    bootSpace: { type: String, default: "" },
    length: { type: Number, default: null },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    wheelbase: { type: Number, default: null },
    bodyType: { type: String, default: "" },
    mileage: { type: Number, default: null },
    groundClearance: { type: Number, default: null },
  },

  isSpecialEdition: { type: Boolean, default: false },

  evDetails: {
    // this field is specific for electric vehicles only
    motorType: { type: String, default: "" },
    fastCharging: { type: Boolean, default: false },
    chargingTimeFast: { type: String, default: "" },
    chargingPortType: { type: String, default: "" },
    batteryCapacity: { type: String, default: "" },
    range: { type: String, default: "" },
    chargingTime: { type: String, default: "" },
    batteryType: { type: String, default: "" },

    chargingTimeAC: { type: Number, default:null },
    chargingPowerAC:{ type: Number, default:null },
    socACfrom:{ type: Number, default:null },
    socACto:{ type: Number, default:null },
    chargingTimeDC: { type: Number, default:null },
    chargingPowerDC:{ type: Number, default:null },
    socDCfrom:{ type: Number, default:null },
    socDCto:{ type: Number, default:null },
  },

  fuelEconomy: {
    city: { type: String, default: "" },
    highway: { type: String, default: "" },
  },
  launchDate: { type: Date },
  description: { type: String, default: "" },
  carFaqs: [
    {
      question: { type: String, default: "" },
      answer: { type: String, default: "" },
    },
  ],
});

variantSchema.index(
  { modelId: 1, slug: 1 },
  { unique: true }
);

const CarVariant = mongoose.model("CarVariant", variantSchema);
export default CarVariant;
