import mongoose from "mongoose";

export const userAddressSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
  },
  default: {
    type: Boolean,
    default: false,
  },
  addressLine1: {
    type: String,
    required: true,
  },
  addressLine2: {
    type: String,
  },
  landmark: {
    type: String,
  },
  pinCode: {
    type: String,
    required: true,
  },
  city: {
    type: String,
    required: true,
  },
  state: {
    type: String,
    required: true,
  },
  userId:{
    type:mongoose.Types.ObjectId,
    required:true,
  },
  isDeleted:{
    type:Boolean,
    default:false
  }
},{ timestamps: true });

export const UserAddress = mongoose.model("UserAddresses", userAddressSchema);
