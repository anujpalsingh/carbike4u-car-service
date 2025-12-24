import mongoose from "mongoose";
import { userAddressSchema } from "../addressModel/AddressModel.js";

const usersSchema = new mongoose.Schema(
  {
    name: {
      type: String,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true
    },
    password: {
      type: String,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type:String,
      enum:["user","admin","dealer"],
      required: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    otp: {
      type: Number,
      default: null,
    },
    token: { type: String, default: null },
    city:{
      type:String,
    },
    defaultAddress:userAddressSchema
  },
  { timestamps: true }
);

export const Users = mongoose.model("Users", usersSchema);
