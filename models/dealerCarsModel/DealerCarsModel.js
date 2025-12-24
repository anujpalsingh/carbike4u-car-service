import mongoose ,{ Schema } from "mongoose";

const DealerCarSchema = new mongoose.Schema({
  // this schema is used for the dealer and the user to upload their cars.
  type: { type: String, enum: ["NEW", "USED"], required: true }, // used car or new car
  // adminCarId: { type: mongoose.Types.ObjectId, ref: "Car" }, // replace with variantId
  userId: {//user is, who added the car.
    type: mongoose.Schema.Types.ObjectId,
    ref: "Users",
    required: true, 
  }, //user id, which can be for dealer or the normal user.
  location: { type: String, default: "" },
  price: { type: Number, required: true },
  discount: {
    value: { type: Number, default: 0 },
    startTime: { type: Date },
    endTime: { type: Date },
    finalPrice: { type: Number }, // Price after discount
  },
  offerText: { type: String, default: "" },

//carImages
  interior:{type:[String],default:[]},
  exterior:{type:[String],default:[]},
  others:{type:[String],default:[]},

  usedCarDetails: {
    kmsDriven: { type: Number, default: 0 },
    yearOfManufacture: { type: String, default: "" },
    // warranty: { type: String, default: "" },
    ownership: { type: String, default: "" },
    insurance: { type: String, default: "" },
    insuranceValidTill: { type: Date, default: null },
    transmission: { type: String, default: "" }, // "manual"
    newCarPrice: { type: String, default: "" },
    fuelType: { type: String, default: "" },
    variant: { type: String, default: "" }, // "1.2 petrol"
    city:{type:String,default:""},
    sampleOffer: [
      {
        title: { type: String, default: "" },
        discount: { type: String, default: "" },
        description: { type: String, default: "" },
        startDate: { type: Schema.Types.Mixed, default: "" },
        endDate: { type: Schema.Types.Mixed, default: "" },
      },
    ],
    location: { type: String, default: "" },
    // sellerType: { type: String, default: "" },
    rto: { type: String, default: "" },
    additionalFeatures: { type: String, default: "" },
    serviceHistory: { type: String, default: "" },
    condition: { type: String, default: "" },
    documentStatus: { type: String, default: "" },
    color:{type:String,default:""},
    negotiable:{type:Boolean,default:false},
    description:{type:String,default:""}, // car is in great condition like that
    status:{type:Boolean , default:false}, // make it true or false based on admin approval.
  },
  sellerDetails: {
    name: { type: String, default: "" },
    contact: { type: String, default: "" },
    email: { type: String, default: "" },
    address: {
      type: Schema.Types.Mixed,
      default: "",
    },
    documents: [{ type: String }],
  },
  isActive: { type: Boolean, default: false },
});

const DealerCars = mongoose.model("DealerCars", DealerCarSchema);
export default DealerCars;