import { handleResponse } from "../../utils/helpers.js";
import DealerCars from "../../models/dealerCarsModel/DealerCarsModel.js";
import mongoose from "mongoose";
import {
  s3Client,
  safeDeleteS3Object,
  safeGetPresignedUrl,
} from "../../utils/s3.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";

export const userAddCar = async (req, res) => {
  const { adminCarId, userId, location, price, usedCarDetails, sellerDetails } =
    req.body;
  if (
    !userId ||
    !adminCarId ||
    !mongoose.Types.ObjectId.isValid(userId) ||
    !mongoose.Types.ObjectId.isValid(adminCarId)
  ) {
    return handleResponse(
      res,
      400,
      "Please provide valid User ID and Admin Car ID",
      false
    );
  }

  // Upload images to S3
  const uploadedKeys = { exterior: [], interior: [], others: [] };

  if (req.files && req.files.length) {
    //   console.log("req.files -> ", req.files);
    await Promise.all(
      req.files.map(async (file) => {
        const folderMap = {
          interior: "cars/interior",
          exterior: "cars/exterior",
          others: "cars/others",
        };

        if (folderMap[file.fieldname]) {
          const key = `${folderMap[file.fieldname]}/${Date.now()}-${
            file.originalname
          }`;

          const command = new PutObjectCommand({
            Bucket:
              (process.env.NODE_ENV || "").toUpperCase() == "DEV"
                ? process.env.AWS_BUCKET_NAME_DEV
                : process.env.AWS_BUCKET_NAME,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
          });

          await s3Client.send(command);

          if (!uploadedKeys[file.fieldname]) {
            uploadedKeys[file.fieldname] = [];
          }
          uploadedKeys[file.fieldname].push(key);
        }
      })
    );
  }

  try {
    const addCar = {
      type: "USED",
      adminCarId,
      userId,
      location,
      price,
      usedCarDetails,
      sellerDetails,
      isActive: true,
      interior: uploadedKeys.interior,
      exterior: uploadedKeys.exterior,
      others: uploadedKeys.others,
    };

    const newCar = await DealerCars.create(addCar);
    handleResponse(res, 201, "Car added successfully", true);
  } catch (err) {
    console.error("Error in adding car", err);
    handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const deleteCar = async (req, res) => {
  const { id } = req.params;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return handleResponse(res, 400, "Invalid id provided", false);
  }
  try {
    await DealerCars.findByIdAndUpdate({ _id: id }, { isActive: false });
    handleResponse(res, 200, "Car deleted successfully", true);
  } catch (err) {
    console.error("Error in deleting car", err);
    handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const updateCar = async (req, res) => {
  const { id } = req.params;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return handleResponse(res, 400, "Invalid Id Provided", false);
  }
  const { adminCarId, userId, location, price, usedCarDetails, sellerDetails } =
    req.body;
  if (
    !userId ||
    !adminCarId ||
    !mongoose.Types.ObjectId.isValid(userId) ||
    !mongoose.Types.ObjectId.isValid(adminCarId)
  ) {
    return handleResponse(
      res,
      400,
      "Please provide valid User ID and Admin Car ID",
      false
    );
  }
  try {
    const uploadedKeys = { exterior: [], interior: [], others: [] };
    const existingCar = await DealerCars.findById(id);
    if (!existingCar) {
      return res.status(404).json({ message: "car not found" });
    }
    const folderMap = {
      interior: "cars/interior",
      exterior: "cars/exterior",
      others: "cars/others",
    };
    const oldImages = [
      ...existingCar.interior,
      ...existingCar.exterior,
      ...existingCar.others,
    ];

    // Delete previous S3 images if new files for that field are uploaded
    if (req.files && req.files.length) {
      const fieldsToDelete = ["interior", "exterior", "others"];
      for (const field of fieldsToDelete) {
        const filesForField = req.files.filter((f) => f.fieldname === field);
        if (filesForField.length && existingCar[field]?.length) {
          await Promise.all(
            existingCar[field].map(async (key) => {
              if (oldImages.length > 0) {
                await Promise.all(
                  oldImages.map((key) => safeDeleteS3Object(key))
                );
              }
            })
          );
        }
      }
    }

    // Upload new images
    if (req.files && req.files.length) {
      for (const file of req.files) {
        const folder = folderMap[file.fieldname];
        if (folder) {
          const key = `${folder}/${Date.now()}-${file.originalname}`;
          const uploadCmd = new PutObjectCommand({
            Bucket:
              (process.env.NODE_ENV || "").toUpperCase() == "DEV"
                ? process.env.AWS_BUCKET_NAME_DEV
                : process.env.AWS_BUCKET_NAME,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
          });
          await s3Client.send(uploadCmd);
          uploadedKeys[file.fieldname].push(key);
        }
      }
    }

    const updateCar = {
      type: "USED",
      adminCarId,
      userId,
      location,
      price,
      usedCarDetails,
      sellerDetails,
      isActive: true,
      interior: uploadedKeys.interior,
      exterior: uploadedKeys.exterior,
      others: uploadedKeys.others,
    };
    await DealerCars.findByIdAndUpdate(id, updateCar);
    handleResponse(res, 200, "Car updated successfully", true);
  } catch (err) {
    console.error("Error in updating car", err);
    handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const getCar = async (req, res) => {
  // const { id } = req.params;
  // if (!id || !mongoose.Types.ObjectId.isValid(id)) {
  //   return handleResponse(res, 400, "invalid id provided!", false);
  // }
  // const { userId } = req.user;
  const userId = "68f0aaf06f20042385524bcc";

  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return handleResponse(res, 400, "invalid user id!", false);
  }

  try {
    let carData = await DealerCars.find({ userId: userId }).populate('adminCarId');
    if (!carData || carData.length == 0) {
      return handleResponse(res, 404, "No Cars Found", false);
    } else {
      const carDataWithUrls = await Promise.all(
        carData.map(async (car) => {
          const carObj = car.toObject();
          const brandInfo = {};
          if (car.brandId && car.brandId.brandIcon) {
            brandInfo.brandIcon = await safeGetPresignedUrl(
              car.brandId.brandIcon
            );
            brandInfo.brandName = car.brandId.brandName;
            brandInfo.slug = car.brandId.slug;
          }

          if (carObj.interior) {
            for (let i = 0; i < carObj.interior.length; i++) {
              carObj.interior[i] = await safeGetPresignedUrl(
                carObj.interior[i]
              );
            }
          }
          if (carObj.exterior) {
            for (let i = 0; i < carObj.exterior.length; i++) {
              carObj.exterior[i] = await safeGetPresignedUrl(
                carObj.exterior[i]
              );
            }
          }
          if (carObj.others) {
            for (let i = 0; i < carObj.others.length; i++) {
              carObj.others[i] = await safeGetPresignedUrl(carObj.others[i]);
            }
          }
          return carObj;
        })
      );
      carData = carDataWithUrls;
    }

    handleResponse(res, 200, "All Cars Fetched Successfully", true, {
      data: carData,
    });
  } catch (err) {
    console.error("error in getting car by id", err);
    handleResponse(res, 500, "internal server error", false);
  }
};

export const filterdCars = async (req, res) => {
  const { query } = req.query;
  if (!query) {
    return handleResponse(res, 400, "please provide query string", false);
  }
  let [min, max] = query.split("-").map((str) => str.trim());

  min = parseInt(min);
  max = parseInt(max);

  try {
    const filter = {
      price: { $gte: min, $lte: max },
    };

    let filteredCars = await DealerCars.find(filter);
    if (!filteredCars) {
      return handleResponse(res, 404, "no cars found", false);
    } else {
      const filteredDataWithUrls = await Promise.all(
        filteredCars.map(async (car) => {
          const carObj = car.toObject();
          const brandInfo = {};
          // if (car.brandId && car.brandId.brandIcon) {
          //   brandInfo.brandIcon = await safeGetPresignedUrl(
          //     car.brandId.brandIcon
          //   );
          //   brandInfo.brandName = car.brandId.brandName;
          //   brandInfo.slug = car.brandId.slug;
          // }

          if (carObj.interior) {
            for (let i = 0; i < carObj.interior.length; i++) {
              carObj.interior[i] = await safeGetPresignedUrl(
                carObj.interior[i]
              );
            }
          }
          if (carObj.exterior) {
            for (let i = 0; i < carObj.exterior.length; i++) {
              carObj.exterior[i] = await safeGetPresignedUrl(
                carObj.exterior[i]
              );
            }
          }
          if (carObj.others) {
            for (let i = 0; i < carObj.others.length; i++) {
              carObj.others[i] = await safeGetPresignedUrl(carObj.others[i]);
            }
          }
          return carObj;
        })
      );
      filteredCars = filteredDataWithUrls;
    }

    handleResponse(res, 200, "All Cars Fetched Successfully", true, {
      data: filteredCars,
    });
  } catch (err) {
    console.error("error in filtering cars", err);
    handleResponse(res, 500, "internal server error", false);
  }
};
