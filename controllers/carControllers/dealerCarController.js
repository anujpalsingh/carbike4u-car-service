import { handleResponse } from "../../utils/helpers.js";
import DealerCars from "../../models/dealerCarsModel/DealerCarsModel.js";
import { Users } from "../../models/userModel/UserModel.js";
import Car from "../../models/carModel/CarModel.js";
import mongoose from "mongoose";
import {
  s3Client,
  safeDeleteS3Object,
  safeGetPresignedUrl,
} from "../../utils/s3.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";

export const addCar = async (req, res) => {
  const {
    type,
    adminCarId,
    userId, //user id, which can be for dealer or the normal user.
    location,
    price,
    discount,
    offerText,
    usedCarDetails,
    sellerDetails,
  } = req.body;
  try {
    if (
      !adminCarId ||
      !mongoose.Types.ObjectId.isValid(adminCarId) ||
      !userId ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return handleResponse(res, 400, "Invalid adminCarId or userId", false);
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

    const newCar = {
      type: type ? type.toUpperCase() : "USED",
      adminCarId,
      userId,
      location,
      price,
      discount,
      offerText,
      usedCarDetails,
      sellerDetails,
      isActive: true,
      interior: uploadedKeys.interior,
      exterior: uploadedKeys.exterior,
      others: uploadedKeys.others,
    };
    const car = await DealerCars.create(newCar);
    handleResponse(res, 201, "Car added successfully", true, { data: car });
  } catch (err) {
    console.error("Error in adding car", err);
    handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const deleteCarWithId = async (req, res) => {
  try {
    const { id } = req.params;
    // const userId = req.user._id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return handleResponse(res, 400, "Invalid Car Id", false);
    }

    // const car = await DealerCars.findOne({ _id: id });
    // if (!car) {
    //   return handleResponse(res, 404, "Car not found", false);
    // }

    // const oldImages = [];
    // oldImages.push(...(car.interior || []));
    // oldImages.push(...(car.exterior || []));
    // oldImages.push(...(car.others || []));

    // // delete old images if any
    // if (oldImages.length > 0) {
    //   await Promise.all(
    //     oldImages.map(async (key) => {
    //       if (oldImages.length > 0) {
    //         await Promise.all(oldImages.map((key) => safeDeleteS3Object(key)));
    //       }
    //     })
    //   );
    // }

    // if (userId.toString() != car.userId.toString()) {
    //   return handleResponse(
    //     res,
    //     400,
    //     "You are not authorized to delete this car",
    //     false
    //   );
    // }

    const deletedCar = await DealerCars.findByIdAndUpdate(
      id,
      { $set: { isActive: false } },
      { new: true }
    );
    if (deletedCar) {
      handleResponse(res, 200, "Car Deleted Successfully", true, {
        data: deletedCar,
      });
    } else {
      handleResponse(res, 404, "No such car found with this id", false);
    }
  } catch (err) {
    console.error("Error in deleting car", err);
    handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const updateCarWithId = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return handleResponse(res, 404, "Invalid Id", false);
  }

  // const userID = req.user._id;

  const {
    type,
    adminCarId,
    userId, //user id, which can be for dealer or the normal user.
    location,
    price,
    discount,
    offerText,
    usedCarDetails,
    sellerDetails,
  } = req.body;
  try {
    if (
      !adminCarId ||
      !mongoose.Types.ObjectId.isValid(adminCarId) ||
      !userId ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return handleResponse(res, 400, "Invalid adminCarId or userId", false);
    }

    const uploadedKeys = { exterior: [], interior: [], others: [] };
    const existingCar = await DealerCars.findById(id);
    if (!existingCar) {
      return res.status(404).json({ message: "car not found" });
    }
    // if (userID.toString() != existingCar.userId.toString()) {
    //   return handleResponse(
    //     res,
    //     400,
    //     "You are not authorized to edit this car",
    //     false
    //   );
    // }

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

    const updatedCar = {
      type: type ? type.toUpperCase() : "USED",
      adminCarId,
      userId,
      location,
      price,
      discount,
      offerText,
      usedCarDetails,
      sellerDetails,
      isActive: true,
      interior: uploadedKeys.interior,
      exterior: uploadedKeys.exterior,
      others: uploadedKeys.others,
    };

    const updatedCarData = await DealerCars.findByIdAndUpdate(id, updatedCar, {
      new: true,
    });
    if (!updatedCarData) {
      return handleResponse(res, 404, "Car not found", false);
    }
    return handleResponse(res, 201, "Car Updated Successfully", true);
  } catch (err) {
    console.error("Error in updating car", err);
    handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const getCarById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return handleResponse(res, 400, "Invalid Car Id", false);
    }
    let car = await DealerCars.findById(id);
    if (!car) {
      return handleResponse(res, 404, "Car not found", false);
    }
    const carObj = car.toObject();
    const brandInfo = {};
    if (car.brandId && car.brandId.brandIcon) {
      brandInfo.brandIcon = await safeGetPresignedUrl(car.brandId.brandIcon);
      brandInfo.brandName = car.brandId.brandName;
      brandInfo.slug = car.brandId.slug;
    }

    if (carObj.interior) {
      for (let i = 0; i < carObj.interior.length; i++) {
        carObj.interior[i] = await safeGetPresignedUrl(carObj.interior[i]);
      }
    }
    if (carObj.exterior) {
      for (let i = 0; i < carObj.exterior.length; i++) {
        carObj.exterior[i] = await safeGetPresignedUrl(carObj.exterior[i]);
      }
    }
    if (carObj.others) {
      for (let i = 0; i < carObj.others.length; i++) {
        carObj.others[i] = await safeGetPresignedUrl(carObj.others[i]);
      }
    }
    carObj.brandInfo = brandInfo;
    car = carObj;
  } catch (err) {
    console.error("Error in getting car by id", err);
    handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const getAllCars = async (req, res) => {
  try {
    let carData = await DealerCars.find().populate("brandId");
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
    console.error("Error in getting all cars", err);
    handleResponse(res, 500, "Internal Server Error!", false);
  }
};

// get used car
// export const getUsedCar = async (req, res) => {
//   let { city } = req.query;
//   city = city.toLowerCase();
//   try {
//     const filter = {

//     }
//   } catch (err) {
//     console.error("Error in getting used cars! ",err);
//     handleResponse(res,500,"Internal Server Error!",false);
//   }
// };
