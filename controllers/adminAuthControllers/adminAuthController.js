import { Users } from "../../models/userModel/UserModel.js";
import {
  comparePassword,
  generateJwtToken,
  handleResponse,
} from "../../utils/helpers.js";

export const adminLoginController = async (req, res) => {
  try {
    const { emailOrPhone, role, password } = req.body;

    if (!emailOrPhone || !role || !password) {
      return handleResponse(res, 400, "Please fill all fields", false);
    }

    const modifiedEmailOrPhone = emailOrPhone?.trim()?.toLowerCase();

    const authenticatedPerson = await Users.findOne(
      {
        $or: [{ phone: modifiedEmailOrPhone }, { email: modifiedEmailOrPhone }],
        role: role,
        isDeleted: false,
      },
      {
        otp: 0,
        city: 0,
        defaultAddress: 0,
        isDeleted: 0,
        __v: 0,
        updatedAt: 0,
        createdAt: 0,
      }
    );

    if (!authenticatedPerson) {
      return handleResponse(res, 400, "User not found", false);
    }

    const isPasswordValid = await comparePassword(
      password,
      authenticatedPerson.password
    );

    if (!isPasswordValid) {
      return handleResponse(res, 400, "Wrong Credentials", false);
    }

    const token = generateJwtToken({
      _id: authenticatedPerson._id,
      phone: authenticatedPerson.phone,
      role: authenticatedPerson.role,
    });

    authenticatedPerson.token = token;

    await authenticatedPerson.save();

    delete authenticatedPerson._doc.password;
    delete authenticatedPerson._doc.token;
    delete authenticatedPerson._doc.updatedAt;

    return handleResponse(res, 200, "Login Successful", true, {
      data: { user: authenticatedPerson, token: token },
    });
  } catch (error) {
    console.log("error", error);
    return handleResponse(res, 500, "Login failed, please try again!");
  }
};
