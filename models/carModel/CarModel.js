import mongoose, { Schema } from "mongoose";

const CarSchema = new Schema(
  {
    slug: { type: String, required: true },
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brands", 
      default: null,
    },
    modelName: { type: String, default: "" },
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
    description: { type: String, default: "" },
    carFaqs: [
      {
        question: { type: String, default: "" },
        answer: { type: String, default: "" },
      },
    ],

    //images
    interiorImages: { type: [String], default: [] },
    exteriorImages: { type: [String], default: [] },
    mainImages: { type: [String], default: [] }, // change to mainImage
    launchDate: { type: Date },
    priceRange: {
      min: { type: Number, default: 0 },
      max: { type: Number, default: 0 },
    },
    isElectric: { type: Boolean, default: false },
    viewCount: { type: Number, default: 0 },
    fuelType: { type: [String], default: [] },
    transmission: { type: [String], default: [] },
    mileage: {
      min: { type: Number },
      max: { type: Number },
    },
    engineDisplacement: {
      min: { type: Number },
      max: { type: Number },
    },
    power: {
      min: { type: Number },
      max: { type: Number },
    },
    seatingCapacity: { type: Number },
    torque: {
      min: { type: Number },
      max: { type: Number },
    },
    driveType: { type: [String], default: [] },
    groundClearance: {
      min: { type: Number },
      max: { type: Number },
    },
    globalNCapRating: { type: Number, default: null },
    bootSpace:{
      min: { type: Number,default:null },
      max: { type: Number,default:null },
    },

    // electric 
    range:{
      min: { type: Number,default:null },
      max: { type: Number,default:null },
    },
    chargingTimeAC:{
      min: { type: Number, default:null },
      max: { type: Number, default:null },
    },
    chargingPowerAC:{
      min: { type: Number, default:null },
      max: { type: Number, default:null },
    },
    socACfrom:{
      min: { type: Number, default:null },
      max: { type: Number, default:null },
    },
    socACto:{
      min: { type: Number, default:null },
      max: { type: Number, default:null },
    },
    chargingTimeDC:{
      min: { type: Number, default:null },
      max: { type: Number, default:null },
    },
    chargingPowerDC:{
      min: { type: Number, default:null },
      max: { type: Number, default:null },
    },
    socDCfrom:{
      min: { type: Number, default:null },
      max: { type: Number, default:null },
    },
    socDCto:{
      min: { type: Number, default:null },
      max: { type: Number, default:null },
    },
  },
  { timestamps: true }
);

CarSchema.index({
  carName: "text",
  // brandName: "text",
  category: "text",
});

const Car = mongoose.models.Car || mongoose.model("Car", CarSchema);
export default Car;
