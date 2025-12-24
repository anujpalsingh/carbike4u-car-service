import { UserAddress } from "../../models/addressModel/AddressModel.js";
import mongoose from "mongoose";
import { handleResponse } from "../../utils/helpers.js";
import { Users } from "../../models/userModel/UserModel.js";

export const createAddress = async (req, res) => {
  try {
    const { type, addressLine1, addressLine2, landmark, pinCode, city, state } =
      req.body;
    const userId = req.user?._id;

    let isDefault = false;

    if (!userId) return handleResponse(res, 400, "UserId is required", false);

    const existingAddress = await UserAddress.find({ userId });

    if (!existingAddress.length) {
      isDefault = true;
    }

    const address = new UserAddress({
      type,
      default: isDefault,
      addressLine1,
      addressLine2,
      landmark,
      pinCode,
      city,
      state,
      userId,
    });

    await address.save();

    if (isDefault) {
      await Users.findByIdAndUpdate(userId, { defaultAddress: address });
    }

    return handleResponse(res, 201, "Address created successfully", true, {
      data: address,
    });
  } catch (error) {
    console.error("error create address", error);
    return handleResponse(res, 500, "Failed to create address");
  }
};

export const getUserAddresses = async (req, res) => {
  try {
    const userId = req.user?._id;
    if (!userId) return handleResponse(res, 400, "UserId is required", false);

    const addresses = await UserAddress.find({ userId, isDeleted: false });

    return handleResponse(res, 200, "Addresses fetched successfully", true, {
      data: addresses,
    });
  } catch (error) {
    console.error("error", error);
    return handleResponse(res, 500, "Failed to fetch addresses");
  }
};

export const getAddressById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return handleResponse(res, 400, "Invalid address ID", false);

    const address = await UserAddress.findById(id);
    if (!address) return handleResponse(res, 404, "Address not found", false);

    return handleResponse(res, 200, "Address fetched successfully", true, {
      data: address,
    });
  } catch (error) {
    console.error("error", error);
    return handleResponse(res, 500, "Failed to fetch address");
  }
};

export const updateAddress = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    if (!mongoose.Types.ObjectId.isValid(id))
      return handleResponse(res, 400, "Invalid address ID", false);

    const existingAddress = await UserAddress.findById(id);
    if (!existingAddress)
      return handleResponse(res, 404, "Address not found", false);

    if (updates.default === true) {
      await UserAddress.updateMany(
        { userId: existingAddress.userId },
        { default: false }
      );
    }

    Object.assign(existingAddress, updates);
    await existingAddress.save();

    return handleResponse(res, 200, "Address updated successfully", true, {
      data: existingAddress,
    });
  } catch (error) {
    console.error("error update address", error);
    return handleResponse(res, 500, "Failed to update address");
  }
};

export const deleteAddress = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return handleResponse(res, 400, "Invalid address ID", false);

    const existingAddress = await UserAddress.findById(id);
    if (!existingAddress)
      return handleResponse(res, 404, "Address not found", false);

    existingAddress.isDeleted = true;
    await existingAddress.save();

    return handleResponse(res, 200, "Address deleted successfully", true);
  } catch (error) {
    console.error("error delete address", error);
    return handleResponse(res, 500, "Failed to delete address");
  }
};
