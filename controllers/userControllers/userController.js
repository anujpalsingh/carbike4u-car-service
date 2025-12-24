import { ROLES } from "../../constants/constants.js";
import { Users } from "../../models/userModel/UserModel.js";
import { generateJwtToken, handleResponse } from "../../utils/helpers.js";
import bcrypt from "bcrypt";

// OLD
export const registerUser = async (req, res) => {
  const { name, email, phone, password } = req.body;

  try {
    if (!email || !password || !name) {
      return handleResponse(res, 400, "All fields required", false);
    }

    const existingUser = await Users.findOne({
      isDeleted: false,
      $or: [{ email }],
    });

    if (existingUser) {
      return handleResponse(
        res,
        400,
        "Email or Username already exists",
        false
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new Users({
      name,
      email,
      phone,
      password: hashedPassword,
    });
    await newUser.save();

    return handleResponse(res, 200, "User registered successfully", true);
  } catch (error) {
    console.log({ error });
    return handleResponse(res, 500);
  }
};

export const sendOtp = async (req, res) => {
  try {
    const { phoneNumber } = req.body;

    if (!phoneNumber) {
      return handleResponse(res, 400, "Phone number is required!", false);
    }

    // TODO: use the existing generateOtp or update later using a third party lib.
    // const otp = generateOtp();
    const otp = 1234;

    const existingUser = await Users.findOne({
      phone: phoneNumber,
      isDeleted: false,
      role:ROLES.USER
    });

    if (existingUser) {
      // TODO: send otp to the existing user

      existingUser.otp = otp;

      existingUser.save();

      return handleResponse(res, 200, "OTP sent successfully", true, {
        data: { existingUser: true },
      });
    } else {
      const newUser = new Users({ phone: phoneNumber, otp,role:ROLES.USER });

      await newUser.save();

      // TODO: send otp to the new user

      return handleResponse(res, 200, "otp sent successfully", true, {
        data: { existingUser: false },
      });
    }
  } catch (error) {
    console.log("error", error);
    return handleResponse(
      res,
      500,
      "Failed to send otp, please try again later"
    );
  }
};

export const verifyOtp = async (req, res) => {
  try {
    const { otp, phoneNumber, fullName } = req.body;

    if (!otp || !phoneNumber) {
      return handleResponse(
        res,
        400,
        "otp and phone number are required!",
        false
      );
    }

    const user = await Users.findOne(
      { phone: phoneNumber, isDeleted: false },
      { __v: 0, createdAt: 0, updatedAt: 0 }
    );

    if (!user) {
      return handleResponse(res, 404, "user not found", false);
    }

    if (!user.name && !fullName) {
      return handleResponse(res, 400, "Full name is required!", false);
    }

    //  TODO: check for otp expiration as well
    if (!user.otp) {
      return handleResponse(
        res,
        400,
        "otp doesn't exist for the user or otp is expired",
        false
      );
    }

    if (otp !== user.otp) {
      return handleResponse(res, 400, "Invalid otp", false);
    }

    const token = generateJwtToken({ _id: user._id, phone: phoneNumber,role:user.role });
    user.token = token;
    user.otp = null;
    // TODO: save token in db (either one or multiple tokens)
    // user.token=token;

    if (fullName) {
      user.name = fullName;
    }

    await user.save();

    return handleResponse(res, 200, "User login successful!", true, {
      data: { user: user },
    });
  } catch (error) {
    console.log("error", error);
    return handleResponse(res, 500);
  }
};
