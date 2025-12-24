import crypto from "crypto";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { CopyObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { s3Client, safeDeleteS3Object } from "./s3.js";
import mongoose from "mongoose";

const BUCKET =
  process.env.NODE_ENV === "DEV"
    ? process.env.AWS_BUCKET_NAME_DEV
    : process.env.AWS_BUCKET_NAME;

export const handleServerErrors = (res, msg = "Internal Server Error") => {
  res.status(500).json({ message: msg, success: false });
};

export const handleResponse = (res, status, msg, success, payload = {}) => {
  if (status === 500) {
    return handleServerErrors(res, msg);
  }

  if (payload?.data) {
    return res
      .status(status)
      .json({ message: msg, success, data: payload.data });
  } else {
    return res.status(status).json({ message: msg, success });
  }
};

export const generateOtp = (length = 6) => {
  const max = 10 ** length;

  const n = crypto.randomInt(0, max);
  return n.toString().padStart(length, "0");
};

export const generateJwtToken = (payload, expiration = "10h") => {
  const token = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: expiration,
  });

  return token;
};

//TODO: move to a new middlewares folder
export const validateData = (schema) => {
  return (req, res, next) => {
    try {
      const { error, value } = schema.validate(req.body, {
        abortEarly: false,
        allowUnknown: true,
        stripUnknown: true,
      });

      if (error) {
        const message = error.details
          .map((detail) => detail.message.replace(/["]/g, ""))
          .join(", ");

        return handleResponse(res, 400, message, false);
      }

      req.body = value;
      next();
    } catch (err) {
      console.error("Joi validation error:", err);
      return handleResponse(res, 500, "Internal server error");
    }
  };
};

export const hashPassword = async (password, saltRounds = 10) => {
  return await bcrypt.hash(password, saltRounds);
};

export const comparePassword = async (password, hashedPassword) => {
  if (!hashedPassword || !password) return false;
  return await bcrypt.compare(password, hashedPassword);
};

export const moveImagesFromTemp = async (imageKeys = [], destinationFolder) => {
  const movedKeys = [];
  const failedKeys = [];
  for (const tempKey of imageKeys) {
    try {
      const fileName = tempKey.split("/").pop();
      const destinationKey = `${destinationFolder}/${fileName}`;

      await s3Client.send(
        new CopyObjectCommand({
          Bucket: BUCKET,
          CopySource: `${BUCKET}/${tempKey}`,
          Key: destinationKey,
        })
      );

      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: BUCKET,
          Key: tempKey,
        })
      );
      console.log(`Moved images of ${destinationFolder}`);
      movedKeys.push(destinationKey);
    } catch (err) {
      console.error("Error moving image:", tempKey, err.message);
      failedKeys.push(tempKey);
    }
  }
  return { movedKeys, failedKeys };
};

export const deleteImages = async (imagesKeys = []) => {
  if (imagesKeys.length === 0) return;

  try {
    await Promise.all(imagesKeys.map((key) => safeDeleteS3Object(key)));
  } catch (err) {
    console.error("Error while deleting array of images!", err);
  }
};

export const seperateArray = async (mainArray) => {
  const firstArray = [];
  const secondArray = [];

  mainArray.forEach((key) => {
    const start = key.split("/")[0];
    if (start === "temp") {
      firstArray.push(key);
    } else {
      secondArray.push(key);
    }
  });

  return [firstArray, secondArray];
};

export const getS3KeyFromUrl = async (s3Url) => {
  const bucketName =
    process.env.NODE_ENV === "DEV"
      ? process.env.AWS_BUCKET_NAME_DEV
      : process.env.AWS_BUCKET_NAME;
  if (!s3Url) return "";
  try {
    const url = new URL(s3Url);
    let key = url.pathname;
    if (key.startsWith("/")) key = key.slice(1);

    const host = url.hostname;
    if (host.includes(bucketName)) {
      return key;
    }

    return key;
  } catch (err) {
    console.error("Invalid URL passed to getS3KeyFromUrl", s3Url, err);
    return "";
  }
};

export const getUrlToKeyArray = async (UrlArray) => {
  return await Promise.all(UrlArray.map((url) => getS3KeyFromUrl(url)));
};

export const checkValidIdOrNot = async (res, id) => {
  const result = mongoose.Types.ObjectId.isValid(id);
  if (!result) {
    return handleResponse(res, 400, "Provided id is not valid!", false);
  }
  return true;
};

/**
 * creates a slug with the input string
 * @param str  string to create slug from.
 * @returns slug created from the str.
 */
export const createSlug = (str) => {
  if (!str) return "";

  return (
    str
      .toString()
      .trim()
      .toLowerCase()
      // replace spaces and underscores with hyphens
      .replace(/[\s_]+/g, "-")
      // remove all non-alphanumeric and non-hyphen characters
      .replace(/[^a-z0-9-]/g, "")
      // replace multiple hyphens with a single one
      .replace(/-+/g, "-")
      // remove hyphens from start and end
      .replace(/^-+|-+$/g, "")
  );
};

export const updateCarSpecs = (car, variant) => {
  const {
    price,
    fuelType,
    transmission,
    mileage,
    engineDisplacement,
    power,
    torque,
    driveType,
    groundClearance,
    bootSpace,
    range,
    chargingTimeAC,
    chargingPowerAC,
    socACfrom,
    socACto,
    chargingTimeDC,
    chargingPowerDC,
    socDCfrom,
    socDCto,
  } = variant;

  if (price !== undefined) {
    if (!car.priceRange) {
      car.priceRange = { min: price, max: price };
    } else {
      if (price < car.priceRange.min) car.priceRange.min = price;
      if (price > car.priceRange.max) car.priceRange.max = price;
    }
  }

  if (fuelType) {
    if (!Array.isArray(car.fuelType)) car.fuelType = [];
    if (!car.fuelType.includes(fuelType)) {
      car.fuelType.push(fuelType);
    }
  }

  if (transmission) {
    if (!Array.isArray(car.transmission)) car.transmission = [];
    if (!car.transmission.includes(transmission)) {
      car.transmission.push(transmission);
    }
  }

  if (mileage !== undefined) {
    if (!car.mileage) {
      car.mileage = { min: mileage, max: mileage };
    } else {
      if (mileage < car.mileage.min) car.mileage.min = mileage;
      if (mileage > car.mileage.max) car.mileage.max = mileage;
    }
  }

  if (engineDisplacement !== undefined) {
    if (!car.engineDisplacement) {
      car.engineDisplacement = {
        min: engineDisplacement,
        max: engineDisplacement,
      };
    } else {
      if (engineDisplacement < car.engineDisplacement.min) {
        car.engineDisplacement.min = engineDisplacement;
      }

      if (engineDisplacement > car.engineDisplacement.max) {
        car.engineDisplacement.max = engineDisplacement;
      }
    }
  }

  if (power !== undefined) {
    if (!car.power) {
      car.power = { min: power, max: power };
    } else {
      if (power < car.power.min) car.power.min = power;
      if (power > car.power.max) car.power.max = power;
    }
  }

  if (torque !== undefined) {
    if (!car.torque) {
      car.torque = { min: torque, max: torque };
    } else {
      if (torque < car.torque.min) car.torque.min = torque;
      if (torque > car.torque.max) car.torque.max = torque;
    }
  }

  if (driveType) {
    if (!Array.isArray(car.driveType)) car.driveType = [];
    if (!car.driveType.includes(driveType)) {
      car.driveType.push(driveType);
    }
  }

  if (groundClearance !== undefined) {
    if (!car.groundClearance) {
      car.groundClearance = { min: groundClearance, max: groundClearance };
    } else {
      if (groundClearance < car.groundClearance.min) {
        car.groundClearance.min = groundClearance;
      }
      if (groundClearance > car.groundClearance.max) {
        car.groundClearance.max = groundClearance;
      }
    }
  }

  if (range !== undefined) {
    if (!car.range) {
      car.range = { min: range, max: range };
    } else {
      if (range < car.range.min) car.range.min = range;
      if (range > car.range.max) car.range.max = range;
    }
  }

  if (chargingPowerAC !== undefined) {
    if (!car.chargingPowerAC) {
      car.chargingPowerAC = { min: range, max: range };
    } else {
      if (chargingPowerAC < car.chargingPowerAC.min) car.chargingPowerAC.min = chargingPowerAC;
      if (chargingPowerAC > car.chargingPowerAC.max) car.chargingPowerAC.max = chargingPowerAC;
    }
  }

  if (chargingTimeAC !== undefined) {
    if (!car.chargingTimeAC) {
      car.chargingTimeAC = { min: range, max: range };
    } else {
      if (chargingTimeAC < car.chargingTimeAC.min) car.chargingTimeAC.min = chargingTimeAC;
      if (chargingTimeAC > car.chargingTimeAC.max) car.chargingTimeAC.max = chargingTimeAC;
    }
  }

  if (socACfrom !== undefined) {
    if (!car.socACfrom) {
      car.socACfrom = { min: range, max: range };
    } else {
      if (socACfrom < car.socACfrom.min) car.socACfrom.min = socACfrom;
      if (socACfrom > car.socACfrom.max) car.socACfrom.max = socACfrom;
    }
  };

  if (socACto !== undefined) {
    if (!car.socACto) {
      car.socACto = { min: range, max: range };
    } else {
      if (socACto < car.socACto.min) car.socACto.min = socACto;
      if (socACto > car.socACto.max) car.socACto.max = socACto;
    }
  };

  if (chargingPowerDC !== undefined) {
    if (!car.chargingPowerDC) {
      car.chargingPowerDC = { min: range, max: range };
    } else {
      if (chargingPowerDC < car.chargingPowerDC.min) car.chargingPowerDC.min = chargingPowerDC;
      if (chargingPowerDC > car.chargingPowerDC.max) car.chargingPowerDC.max = chargingPowerDC;
    }
  }

  if (chargingTimeDC !== undefined) {
    if (!car.chargingTimeDC) {
      car.chargingTimeDC = { min: range, max: range };
    } else {
      if (chargingTimeDC < car.chargingTimeDC.min) car.chargingTimeDC.min = chargingTimeDC;
      if (chargingTimeDC > car.chargingTimeDC.max) car.chargingTimeDC.max = chargingTimeDC;
    }
  };

  if (socDCto !== undefined) {
    if (!car.socDCto) {
      car.socDCto = { min: range, max: range };
    } else {
      if (socDCto < car.socDCto.min) car.socDCto.min = socDCto;
      if (socDCto > car.socDCto.max) car.socDCto.max = socDCto;
    }
  };

  if (socDCfrom !== undefined) {
    if (!car.socDCfrom) {
      car.socDCfrom = { min: range, max: range };
    } else {
      if (socDCfrom < car.socDCfrom.min) car.socDCfrom.min = socDCfrom;
      if (socDCfrom > car.socDCfrom.max) car.socDCfrom.max = socDCfrom;
    }
  };

  if (bootSpace !== undefined) {
    if (!car.bootSpace) {
      car.bootSpace = { min: range, max: range };
    } else {
      if (bootSpace < car.bootSpace.min) car.bootSpace.min = bootSpace;
      if (bootSpace > car.bootSpace.max) car.bootSpace.max = bootSpace;
    }
  };
};

export const basicCarSelectionPipeline = ({ before = [], after = [] } = {}) => {
  const pipeline = [
    ...before,
    {
      $lookup: {
        from: "brands",
        localField: "brandId",
        foreignField: "_id",
        as: "brand",
      },
    },
    {
      $unwind: {
        path: "$brand",
      },
    },
    {
      $project: {
        "brand.brandIcon": 0,
        "brand.__v": 0,
        "brand.updatedAt": 0,
        "brand.createdAt": 0,
        brandId: 0,
        interiorImages: 0,
        exteriorImages: 0,
        __v: 0,
        updatedAt: 0,
        createdAt: 0,
      },
    },
    ...after,
  ];

  return pipeline;
};
