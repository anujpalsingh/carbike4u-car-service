import { ROLES } from "./constants/constants.js";
import { Users } from "./models/userModel/UserModel.js";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { hashPassword } from "./utils/helpers.js";

dotenv.config();

const MONGO_URL = process.env.MONGODB_URL;

export const createInitialAdmin = async () => {
  try {
    const adminPhone = process.env.ADMIN_PHONE;
    const email = process.env.ADMIN_EMAIL;
    const adminName = process.env.ADMIN_NAME;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminPhone || !email || !adminPassword) {
      return;
    }

    const hashedPassword = await hashPassword(adminPassword);

    const existing = await Users.findOne({
      phone: adminPhone,
      role: ROLES.ADMIN,
      isDeleted: false,
    });
    if (!existing) {
      await Users.create({
        name: adminName,
        phone: adminPhone,
        role: ROLES.ADMIN,
        email: email,
        password: hashedPassword,
      });

      // console.log(`Initial admin created (${adminPhone})`);
    } else {
      // console.log(`Admin already exists (${adminPhone})`);
    }
  } catch (error) {
    console.log("error in creating admin: ", error);
  }
};

if (!MONGO_URL) {
  console.error(" MONGO_URL not found in .env");
  process.exit(1);
}

(async () => {
  try {
    await mongoose.connect(MONGO_URL, {
      dbName: process.env.MONGO_DB_NAME,
    });
    console.log("Connected to MongoDB");

    await createInitialAdmin();

    // console.log("process completed");
  } catch (err) {
    console.log("error", err);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
})();
