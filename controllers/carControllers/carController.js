import mongoose from "mongoose";
import Car from "../../models/carModel/CarModel.js";
import {
  handleResponse,
  getUrlToKeyArray,
  moveImagesFromTemp,
  deleteImages,
  seperateArray,
  createSlug,
  basicCarSelectionPipeline,
} from "../../utils/helpers.js";
import { safeGetPresignedUrl } from "../../utils/s3.js";
import { getRedisClient } from "../../utils/redis.js";

export const getAllCars = async (req, res) => {
  try {
    const pipeline = basicCarSelectionPipeline();

    let carData = await Car.aggregate(pipeline);

    if (!carData) {
      return handleResponse(res, 404, "No cars found", false);
    } else {
      const carDataWithUrls = await Promise.all(
        carData.map(async (car) => {
          const carObj = car;
          const brandInfo = {};
          if (car.brand && car.brand.brandIcon) {
            brandInfo.brandIcon = await safeGetPresignedUrl(
              car.brandId.brandIcon
            );
            brandInfo.brandName = car.brandId.brandName;
            brandInfo.slug = car.brandId.slug;
          }

          // if (carObj.interiorImages) {
          //   for (let i = 0; i < carObj.interiorImages.length; i++) {
          //     carObj.interiorImages[i] = await safeGetPresignedUrl(
          //       carObj.interiorImages[i]
          //     );
          //   }
          // }
          // if (carObj.exteriorImages) {
          //   for (let i = 0; i < carObj.exteriorImages.length; i++) {
          //     carObj.exteriorImages[i] = await safeGetPresignedUrl(
          //       carObj.exteriorImages[i]
          //     );
          //   }
          // }
          if (carObj.mainImages) {
            for (let i = 0; i < carObj.mainImages.length; i++) {
              carObj.mainImages[i] = await safeGetPresignedUrl(
                carObj.mainImages[i]
              );
            }
          }
          // if (carObj.colours && carObj.colours.length) {
          //   for (let i = 0; i < carObj.colours.length; i++) {
          //     carObj.colours[i].img = await safeGetPresignedUrl(
          //       carObj.colours[i].img
          //     );
          //   }
          // }
          return carObj;
        })
      );
      carData = carDataWithUrls;
      return handleResponse(res, 200, "All Cars Found", true, {
        data: carData,
      });
    }
  } catch (err) {
    console.error("Error in getting all cars", err);
    handleResponse(res, 500, "Internal Server Error!");
  }
};

export const getSingleCar = async (req, res) => {
  const { slugOrId } = req.params;
  if (!slugOrId) {
    return handleResponse(res, 404, "Invalid ID", false);
  }

  const query = mongoose.Types.ObjectId.isValid(slugOrId)
    ? { _id: new mongoose.Types.ObjectId(slugOrId) }
    : { slug: slugOrId };

  try {
    const pipeline = [
      {
        $match: {
          ...query,
        },
      },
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
          __v: 0,
          updatedAt: 0,
          createdAt: 0,
        },
      },
    ];

    let [car] = await Car.aggregate(pipeline);

    if (!car) {
      return handleResponse(res, 404, "No car found with this id", false);
    } else {
      // car.viewCount = (car.viewCount || 0) + 1;
      // await car.save();
      // const brandInfo = {};
      // if (car.brand && car.brand.brandIcon) {
      //   brandInfo.brandIcon = await safeGetPresignedUrl(car.brandId.brandIcon);
      //   brandInfo.brandName = car.brandId.brandName;
      //   brandInfo.slug = car.brandId.slug;
      // }

      const carObj = car;
      if (carObj.interiorImages) {
        for (let i = 0; i < carObj.interiorImages.length; i++) {
          carObj.interiorImages[i] = await safeGetPresignedUrl(
            carObj.interiorImages[i]
          );
        }
      }
      if (carObj.exteriorImages) {
        for (let i = 0; i < carObj.exteriorImages.length; i++) {
          carObj.exteriorImages[i] = await safeGetPresignedUrl(
            carObj.exteriorImages[i]
          );
        }
      }
      if (carObj.mainImages) {
        for (let i = 0; i < carObj.mainImages.length; i++) {
          carObj.mainImages[i] = await safeGetPresignedUrl(
            carObj.mainImages[i]
          );
        }
      }
      if (carObj.colours && carObj.colours.length) {
        for (let i = 0; i < carObj.colours.length; i++) {
          carObj.colours[i].img = await safeGetPresignedUrl(
            carObj.colours[i].img
          );
        }
      }
      // carObj.brandInfo = brandInfo;
      car = carObj;
      await Car.updateOne({ _id: car._id }, { $inc: { viewCount: 1 } });
      return handleResponse(res, 200, "Car Found", true, { data: car });
    }
  } catch (err) {
    console.error("Error in getting single car", err);
    handleResponse(res, 500, "Internal Server Error!");
  }
};

export const createNewCar = async (req, res) => {
  const {
    modelName,
    brandId,
    description,
    launchDate,
    isElectric,
    mainImages = [],
    interiorImages = [],
    exteriorImages = [],
  } = req.body;

  const colours = req.body.colours || [];
  const carFaqs = req.body.carFaqs || [];

  if (brandId && !mongoose.Types.ObjectId.isValid(brandId)) {
    return handleResponse(res, 400, "Invalid brandId", false);
  }

  const priceRange = req.body.priceRange || { min: 0, max: 0 };

  const [mainResult, interiorResult, exteriorResult] = await Promise.all([
    moveImagesFromTemp(mainImages, "cars/main"),
    moveImagesFromTemp(interiorImages, "cars/interior"),
    moveImagesFromTemp(exteriorImages, "cars/exterior"),
  ]); // if you don't want to use the promise.all just remove it and use them seperately , const mainResult = moveImagesFromTemp();

  const colorImages = colours.map((c) => c.img).filter(Boolean); // only non-empty images
  const { movedKeys: colorMovedKeys = [] } = await moveImagesFromTemp(
    colorImages,
    "cars/colors"
  );

  let movedIndex = 0;
  const updatedColours = colours.map((color) => {
    // Only update temp images that actually moved
    if (!color.img || !color.img.startsWith("temp")) return color;
    const newImgKey = colorMovedKeys[movedIndex++];
    if (!newImgKey) {
      // Move failed, skip updating
      return color;
    }
    return { ...color, img: newImgKey };
  });

  // if (allFailed.length > 0) {
  //   console.warn("Some images failed to move:", allFailed);
  //   throw new Error(`Failed to move some images: ${allFailed.join(", ")}`);
  // }

  const slug = createSlug(modelName);

  const newCar = {
    slug,
    modelName,
    brandId,
    priceRange,
    description,
    isElectric,
    launchDate,
    colours: updatedColours || [],
    carFaqs: carFaqs || [],
    mainImages: mainResult.movedKeys,
    interiorImages: interiorResult.movedKeys,
    exteriorImages: exteriorResult.movedKeys,
  };
  try {
    const car = await Car.create(newCar);
    return handleResponse(res, 201, "Car created successfully", true, {
      data: car,
    });
  } catch (err) {
    console.error("Error creating a new car", err);
    handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const updateCarById = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return handleResponse(res, 404, "Invalid Id", false);
  }

  const { modelName, brandId, description, launchDate, isElectric, carFaqs } =
    req.body;

  if (brandId && !mongoose.Types.ObjectId.isValid(brandId)) {
    return handleResponse(res, 400, "Invalid brandId", false);
  }

  const priceRange = req.body.priceRange || { min: 0, max: 0 };

  // const uploadedKeys = { exterior: [], interior: [], others: [] };
  const existingCar = await Car.findById(id);
  if (!existingCar) {
    return res.status(404).json({ message: "car not found" });
  }

  const mainImages = req.body.mainImages || [];
  const interiorImages = req.body.interiorImages || [];
  const exteriorImages = req.body.exteriorImages || [];

  const [movedMainImages, keepMainImages] = await seperateArray(mainImages);
  const [movedInteriorImages, keepInteriorImages] = await seperateArray(
    interiorImages
  );
  const [movedExteriorImages, keepExteriorImages] = await seperateArray(
    exteriorImages
  );

  const mainResult = await moveImagesFromTemp(movedMainImages, "cars/main");
  const mainInterior = await moveImagesFromTemp(
    movedInteriorImages,
    "cars/interior"
  );
  const mainExterior = await moveImagesFromTemp(
    movedExteriorImages,
    "cars/exterior"
  );
  const keepMainImagesKey = await getUrlToKeyArray(keepMainImages);
  const keepInteriorImagesKey = await getUrlToKeyArray(keepInteriorImages);
  const keepExteriorImagesKey = await getUrlToKeyArray(keepExteriorImages);

  // merge old + new images
  const updatedMainImages = [
    ...existingCar.mainImages.filter((img) => keepMainImagesKey.includes(img)), // keep old images that were not removed
    ...mainResult.movedKeys, // add new images
  ];

  const updatedInteriorImages = [
    ...existingCar.interiorImages.filter((img) =>
      keepInteriorImagesKey.includes(img)
    ),
    ...mainInterior.movedKeys,
  ];

  const updatedExteriorImages = [
    ...existingCar.exteriorImages.filter((img) =>
      keepExteriorImagesKey.includes(img)
    ),
    ...mainExterior.movedKeys,
  ];

  const deleteMainImages = existingCar?.mainImages.filter(
    (img) => !keepMainImagesKey.includes(img)
  );
  const deleteInteriorImages = existingCar?.interiorImages.filter(
    (img) => !keepInteriorImagesKey.includes(img)
  );
  const deleteExteriorImages = existingCar?.exteriorImages.filter(
    (img) => !keepExteriorImagesKey.includes(img)
  );

  const newColours = req.body.colours || [];
  const colorImages = newColours.map((c) => c.img).filter(Boolean);
  const [movedColours, keepColours] = await seperateArray(colorImages);

  const { movedKeys: movedColorKeys = [] } = await moveImagesFromTemp(
    movedColours,
    "cars/colors"
  );

  const keepColoursKey = await getUrlToKeyArray(keepColours);

  // const remainingColours = existingCar.colours.filter((oldColor) =>
  //   keepColoursKey.some((rem) => rem === oldColor.img)
  // );

  const deleteColours = existingCar?.colours.filter(
    (color) => !keepColoursKey.some((rem) => rem === color.img)
  );

  // let movedIndex = 0;

  // const processedNewColours = newColours.map((color) => {
  //   if (!color.img) return color;
  //   // only replace if it was from temp/
  //   if (color.img.startsWith("temp/")) {8
  //     const newImgKey = movedColorKeys[movedIndex++] || color.img;
  //     return { ...color, img: newImgKey };
  //   }
  //   return color;
  // });

  let movedIndex = 0;
  let keptIndex = 0;
  const processedNewColours = newColours.map((color) => {
    if (!color.img) return color;
    // only replace if it was from temp/
    if (color.img.startsWith("temp/")) {
      const newImgKey = movedColorKeys[movedIndex++] || color.img;
      return { ...color, img: newImgKey };
    } else {
      return {
        ...color,
        img: keepColoursKey[keptIndex++],
      };
    }
  });

  const updatedColours = [...processedNewColours];

  if (deleteColours.length) await deleteImages(deleteColours);
  if (deleteMainImages.length) await deleteImages(deleteMainImages);
  if (deleteInteriorImages.length) await deleteImages(deleteInteriorImages);
  if (deleteExteriorImages.length) await deleteImages(deleteExteriorImages);

  // const folderMap = {
  //   interior: "cars/interior",
  //   exterior: "cars/exterior",
  //   others: "cars/others",
  // };
  // const oldImages = [
  //   ...existingCar.interior,
  //   ...existingCar.exterior,
  //   ...existingCar.others,
  // ];

  // // Delete previous S3 images if new files for that field are uploaded
  // if (req.files && req.files.length) {
  //   const fieldsToDelete = ["interior", "exterior", "others"];
  //   for (const field of fieldsToDelete) {
  //     const filesForField = req.files.filter((f) => f.fieldname === field);
  //     if (filesForField.length && existingCar[field]?.length) {
  //       await Promise.all(
  //         existingCar[field].map(async (key) => {
  //           if (oldImages.length > 0) {
  //             await Promise.all(
  //               oldImages.map((key) => safeDeleteS3Object(key))
  //             );
  //           }
  //         })
  //       );
  //     }
  //   }
  // }

  // // Upload new images
  // if (req.files && req.files.length) {
  //   for (const file of req.files) {
  //     const folder = folderMap[file.fieldname];
  //     if (folder) {
  //       const key = `${folder}/${Date.now()}-${file.originalname}`;
  //       const uploadCmd = new PutObjectCommand({
  //         Bucket:
  //           (process.env.NODE_ENV || "").toUpperCase() == "DEV"
  //             ? process.env.AWS_BUCKET_NAME_DEV
  //             : process.env.AWS_BUCKET_NAME,
  //         Key: key,
  //         Body: file.buffer,
  //         ContentType: file.mimetype,
  //       });
  //       await s3Client.send(uploadCmd);
  //       uploadedKeys[file.fieldname].push(key);
  //     }
  //   }
  // }

  const updateCar = {
    modelName,
    brandId,
    priceRange,
    description,
    isElectric,
    launchDate,
    colours: updatedColours || [],
    carFaqs: carFaqs || [],
    mainImages: updatedMainImages || [],
    interiorImages: updatedInteriorImages || [],
    exteriorImages: updatedExteriorImages || [],
  };

  try {
    const updatedCar = await Car.findByIdAndUpdate({ _id: id }, updateCar, {
      new: true,
    });
    if (!updatedCar) {
      return handleResponse(res, 404, "No car found with this id", false);
    } else {
      return handleResponse(res, 200, "Car Updated Successfully", true);
    }
  } catch (err) {
    console.log("Error updating the car", err);
    handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const deleteCarById = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return handleResponse(res, 404, "Invalid Id", false);
  }
  try {
    const car = await Car.findByIdAndDelete(id);
    if (!car) {
      return handleResponse(res, 404, "Car not found", false);
    }

    const interiorImages = car.interiorImages || [];
    const exteriorImages = car.exteriorImages || [];
    const mainImages = car.mainImages || [];
    const colorImages = (car.colours || []).map((c) => c.img).filter(Boolean);

    // delete all in parallel for speed
    await Promise.all([
      deleteImages(interiorImages),
      deleteImages(exteriorImages),
      deleteImages(mainImages),
      deleteImages(colorImages),
    ]);

    // const oldImages = [];
    // oldImages.push(...(car.interiorImages || []));
    // oldImages.push(...(car.exteriorImages || []));
    // oldImages.push(...(car.mainImages || []));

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

    handleResponse(res, 200, "Car Deleted Successfully", true);
  } catch (err) {
    console.log("Error deleting the car", err);
    handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const compareCars = async (req, res) => {
  const { carSlugs } = req.params;

  const carSlugsArray = carSlugs?.split("(vs)");

  if (!carSlugsArray?.length) {
    return handleResponse(res, 400, "Please Provide a valid carID!", false);
  }

  const pipeline = basicCarSelectionPipeline({
    before: [{ $match: { slug: { $in: carSlugsArray } } }],
  });

  try {
    const result = await Car.aggregate(pipeline);

    const carsWithImages = await Promise.all(
      result.map(async (car) => {
        if (car?.mainImages?.length) {
          for (let i = 0; i < car.mainImages.length; i++) {
            car.mainImages[i] = await safeGetPresignedUrl(car.mainImages[i]);
          }
        }
        return car;
      })
    );

    return handleResponse(res, 200, "Car Fetched Successfully!", true, {
      data: carsWithImages,
    });
  } catch (err) {
    console.error("Error while compareCars!", err);
    handleResponse(res, 500, "Internal Server Error!");
  }
};

export const mostSearchedCars = async (req, res) => {
  try {
    // let carData = await Car.find({}).sort({ viewCount: -1 }).limit(10);

    let carData = await Car.aggregate(
      basicCarSelectionPipeline({
        after: [
          {
            $sort: {
              viewCount: -1,
            },
          },
          {
            $limit: 10,
          },
        ],
      })
    );

    if (!carData) {
      return handleResponse(res, 404, "No cars found", false);
    } else {
      const carDataWithUrls = await Promise.all(
        carData.map(async (car) => {
          const carObj = car;
          // const brandInfo = {};
          // if (car.brandId && car.brandId.brandIcon) {
          //   brandInfo.brandIcon = await safeGetPresignedUrl(
          //     car.brandId.brandIcon
          //   );
          //   brandInfo.brandName = car.brandId.brandName;
          //   brandInfo.slug = car.brandId.slug;
          // }

          // if (carObj.interiorImages) {
          //   for (let i = 0; i < carObj.interiorImages.length; i++) {
          //     carObj.interiorImages[i] = await safeGetPresignedUrl(
          //       carObj.interiorImages[i]
          //     );
          //   }
          // }
          // if (carObj.exteriorImages) {
          //   for (let i = 0; i < carObj.exteriorImages.length; i++) {
          //     carObj.exteriorImages[i] = await safeGetPresignedUrl(
          //       carObj.exteriorImages[i]
          //     );
          //   }
          // }
          if (carObj.mainImages) {
            for (let i = 0; i < carObj.mainImages.length; i++) {
              carObj.mainImages[i] = await safeGetPresignedUrl(
                carObj.mainImages[i]
              );
            }
          }
          // if (carObj.colours && carObj.colours.length) {
          //   for (let i = 0; i < carObj.colours.length; i++) {
          //     carObj.colours[i].img = await safeGetPresignedUrl(
          //       carObj.colours[i].img
          //     );
          //   }
          // }
          return carObj;
        })
      );
      carData = carDataWithUrls;
    }
    handleResponse(res, 200, "Most Searched Cars", true, { data: carData });
  } catch (err) {
    console.error("Error while fetching most searched cars", err);
    handleResponse(res, 500, "Internal server error", false);
  }
};

export const offersOnCars = async (req, res) => {
  try {
    let carData = await Car.find({ hasOffer: true }); //.select('offerText'); it will only fetch offer text
    if (!carData) {
      return handleResponse(res, 404, "No cars found", false);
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

          if (carObj.interiorImages) {
            for (let i = 0; i < carObj.interiorImages.length; i++) {
              carObj.interiorImages[i] = await safeGetPresignedUrl(
                carObj.interiorImages[i]
              );
            }
          }
          if (carObj.exteriorImages) {
            for (let i = 0; i < carObj.exteriorImages.length; i++) {
              carObj.exteriorImages[i] = await safeGetPresignedUrl(
                carObj.exteriorImages[i]
              );
            }
          }
          if (carObj.mainImages) {
            for (let i = 0; i < carObj.mainImages.length; i++) {
              carObj.mainImages[i] = await safeGetPresignedUrl(
                carObj.mainImages[i]
              );
            }
          }
          if (carObj.colours && carObj.colours.length) {
            for (let i = 0; i < carObj.colours.length; i++) {
              carObj.colours[i].img = await safeGetPresignedUrl(
                carObj.colours[i].img
              );
            }
          }
          return carObj;
        })
      );
      carData = carDataWithUrls;
    }
    handleResponse(res, 200, "Offers On Cars", true, { data: carData });
  } catch (err) {
    console.error("Error while fetching offers on cars", err);
    handleResponse(res, 500, "Internal server error", false);
  }
};

// export const filterCars = async (req, res) => {
//   try {
//     const cars = await Car.find({});
//     const budgets = new Set();
//     const brands = new Set();
//     const fuelTypes = new Set();
//     const transmissions = new Set();
//     const seats = new Set();
//     const cities = new Set();

//     cars.forEach((car) => {
//       brands.add(car.brandName);
//       fuelTypes.add(car.fuelType || car.keySpecifications?.fuelType);
//       transmissions.add(car.keySpecifications?.transmission);
//       seats.add(car.keySpecifications?.seatingCapacity);
//       cities.add(car.location?.address);

//       const price = car.priceSpec?.exShowroomPrice || 0;
//       if (price > 0 && price <= 500000) budgets.add("1 - 5 Lakh");
//       else if (price <= 1000000) budgets.add("5 - 10 Lakh");
//       else if (price <= 2000000) budgets.add("10 - 20 Lakh");
//       else if (price <= 5000000) budgets.add("20 - 50 Lakh");
//       else if (price <= 10000000) budgets.add("50 Lakh - 1 Crore");
//       else if (price > 10000000) budgets.add("Above 1 Crore");
//     });
//     handleResponse(res, 200, "Filter Options", true, {
//       budgets: [...budgets],
//       brands: [...brands],
//       fuelTypes: [...fuelTypes],
//       transmissions: [...transmissions],
//       seats: [...seats],
//       cities: [...cities],
//     });
//   } catch (err) {
//     console.error("Error while filtering cars", err);
//     handleResponse(res, 500, "Internal server error", false);
//   }
// };

export const filterCars = async (req, res) => {
  try {
    const {
      brand,
      fuelType,
      transmission,
      seats,
      minPrice,
      maxPrice,
      page = 1,
      limit = 20,
    } = req.query;
    const matchStage = {};
    const clean = (value) => {
      return value && value !== "null" && value !== "undefined" ? value : null;
    };

    // make the database indexing of all the field that we use to filter in the schema -
    //carSchema.index({brandName:1});

    if (clean(brand)) matchStage.brandName = clean(brand);
    if (clean(fuelType)) matchStage.fuelType = clean(fuelType);
    if (clean(transmission)) matchStage["keySpecifications.transmission"] = clean(transmission);
    if (clean(seats)) matchStage["keySpecifications.seatingCapacity"] = Number(seats);

    if (clean(minPrice) || clean(maxPrice)) {
      matchStage["priceSpec.exShowroomPrice"] = {};
      if (clean(minPrice)) matchStage["priceSpec.exShowroomPrice"].$gte = Number(minPrice);
      if (clean(maxPrice)) matchStage["priceSpec.exShowroomPrice"].$lte = Number(maxPrice);
    }

    const cacheKey = `cars:${JSON.stringify(
      req.query
    )}:page:${page}:limit:${limit}`;

    const redisClient = await getRedisClient();

    const cached = await redisClient.get(cacheKey);
    if (cached) {
      return handleResponse(res, 200, "Filtered cars (cached)", true, {
        data: JSON.parse(cached),
      });
    }

    const result = await Car.aggregate([
      {
        $match: matchStage,
      },
      {
        $facet: {
          cars: [
            { $sort: { updateAt: -1 } },
            { $skip: (Number(page) - 1) * Number(limit) },
            { $limit: Number(limit) },
          ],
          // brandName:[
          //   {$group:{_id:null,brands:{$addToSet:'$brandName'}}},
          //   {$project:{_id:0,brands:1}},
          // ],

          fuelTypes: [
            {
              $group: {
                _id: null,
                fuelTypes: { $addToSet: "$keySpecifications.fuelType" },
              },
            },
            { $project: { _id: 0, fuelTypes: 1 } },
          ],
          // seats:[
          //   {$group:{_id:null,seats:{$addToSet:'$seats'}}},
          //   {$project:{_id:0,seats:1}}
          // ]

          priceRanges: [
            {
              $bucket: {
                groupBy: "$priceSpec.exShowroomPrice",
                boundaries: [0, 500000, 1000000, 2000000, 5000000, 10000000],
                default: "Above 1 Crore",
                output: { count: { $sum: 1 } },
              },
            },
          ],
        },
      },
    ]);

    const formattedFilters = {
      brands: result[0].filters[0]?.brands || [],
      fuelTypes: result[0].fuelTypes[0]?.fuelTypes || [],
      transmissions: result[0].transmissions[0]?.transmissions || [],
      seats: result[0].seats[0]?.seats || [],
      priceRanges: result[0].priceRanges.map((range) => {
        if (range._id === "Above 1 Crore") return { label: "Above ₹1 Crore", count: range.count };
        const boundaries = [0, 500000, 1000000, 2000000, 5000000, 10000000];
        const idx = boundaries.indexOf(range._id);
        return {
          label: `₹${range._id / 100000}L - ₹${boundaries[idx + 1] / 100000}L`,
          count: range.count,
        };
      }),
    };

    const responseData = {
      cars: result[0].cars,
      filters: formattedFilters,
    };

    await redisClient.setEx(cacheKey, 300, JSON.stringify(responseData)); //setted the cacheKey for 5 minutes.
    handleResponse(res, 200, "Filtered Cars", { data: responseData }, true);
  } catch (err) {
    console.error("Error while filtering cars!", err);
    handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const upcomingCars = async (req, res) => {
  try {
    // let carData = await Car.find({ launchDate: { $gt: new Date() } }).sort({
    //   launchDate: 1,
    // });

    const pipeline = [
      ...basicCarSelectionPipeline({
        before: [
          {
            $match: {
              launchDate: { $gt: new Date() },
            },
          },
        ],
        after: [
          {
            $sort: {
              viewCount: -1,
            },
          },
          {
            $limit: 10,
          },
        ],
      }),
    ];

    let carData = await Car.aggregate(pipeline);

    if (!carData) {
      return handleResponse(res, 404, "No cars found", false);
    } else {
      const carDataWithUrls = await Promise.all(
        carData.map(async (car) => {
          const carObj = car;
          // const brandInfo = {};
          // if (car.brandId && car.brandId.brandIcon) {
          //   brandInfo.brandIcon = await safeGetPresignedUrl(
          //     car.brandId.brandIcon
          //   );
          //   brandInfo.brandName = car.brandId.brandName;
          //   brandInfo.slug = car.brandId.slug;
          // }

          // if (carObj.interiorImages) {
          //   for (let i = 0; i < carObj.interiorImages.length; i++) {
          //     carObj.interiorImages[i] = await safeGetPresignedUrl(
          //       carObj.interiorImages[i]
          //     );
          //   }
          // }
          // if (carObj.exteriorImages) {
          //   for (let i = 0; i < carObj.exteriorImages.length; i++) {
          //     carObj.exteriorImages[i] = await safeGetPresignedUrl(
          //       carObj.exteriorImages[i]
          //     );
          //   }
          // }
          if (carObj.mainImages) {
            for (let i = 0; i < carObj.mainImages.length; i++) {
              carObj.mainImages[i] = await safeGetPresignedUrl(
                carObj.mainImages[i]
              );
            }
          }
          if (carObj.colours && carObj.colours.length) {
            for (let i = 0; i < carObj.colours.length; i++) {
              carObj.colours[i].img = await safeGetPresignedUrl(
                carObj.colours[i].img
              );
            }
          }
          return carObj;
        })
      );
      carData = carDataWithUrls;
    }
    handleResponse(res, 200, "Upcoming Cars", true, { data: carData });
  } catch (err) {
    console.error("Error while fetching upcoming cars", err);
    handleResponse(res, 500, "Internal server error", false);
  }
};

export const newlyLaunchedCars = async (req, res) => {
  const daysAgo = 30;
  const dateThreshold = new Date();
  dateThreshold.setDate(dateThreshold.getDate() - daysAgo);

  const pipeline = [
    ...basicCarSelectionPipeline({
      before: [
        {
          $match: {
            launchDate: { $gte: dateThreshold },
          },
        },
      ],
      after: [
        {
          $sort: {
            viewCount: -1,
          },
        },
        {
          $limit: 10,
        },
      ],
    }),
  ];

  try {
    // const filter = {
    //   launchDate: { $gte: dateThreshold },
    // };

    // let carData = await Car.find(filter).sort({ launchDate: -1 }).limit(10);
    let carData = await Car.aggregate(pipeline);

    if (!carData) {
      return handleResponse(res, 404, "No cars found", false);
    } else {
      const carDataWithUrls = await Promise.all(
        carData.map(async (car) => {
          const carObj = car;
          if (carObj.mainImages) {
            for (let i = 0; i < carObj.mainImages.length; i++) {
              carObj.mainImages[i] = await safeGetPresignedUrl(
                carObj.mainImages[i]
              );
            }
          }
          return carObj;
        })
      );
      carData = carDataWithUrls;
    }
    handleResponse(res, 200, "Newly Launched Cars", true, { data: carData });
  } catch (err) {
    console.error("Error while fetching newly launched cars", err);
    handleResponse(res, 500, "Internal server error", false);
  }
};

export const searchSuggestion = async (req, res) => {
  const { query } = req.query;
  if (!query) {
    return handleResponse(res, 400, "Query parameter missing", false);
  }
  try {
    let carData = await Car.find(
      { $text: { $search: query } },
      { score: { $meta: "textScore" } }
    ).sort({ score: { $meta: "textScore" } });

    if (!carData) {
      return handleResponse(res, 404, "No cars found", false);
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

          if (carObj.interiorImages) {
            for (let i = 0; i < carObj.interiorImages.length; i++) {
              carObj.interiorImages[i] = await safeGetPresignedUrl(
                carObj.interiorImages[i]
              );
            }
          }
          if (carObj.exteriorImages) {
            for (let i = 0; i < carObj.exteriorImages.length; i++) {
              carObj.exteriorImages[i] = await safeGetPresignedUrl(
                carObj.exteriorImages[i]
              );
            }
          }
          if (carObj.mainImages) {
            for (let i = 0; i < carObj.mainImages.length; i++) {
              carObj.mainImages[i] = await safeGetPresignedUrl(
                carObj.mainImages[i]
              );
            }
          }

          if (carObj.colours && carObj.colours.length) {
            for (let i = 0; i < carObj.colours.length; i++) {
              carObj.colours[i].img = await safeGetPresignedUrl(
                carObj.colours[i].img
              );
            }
          }

          return carObj;
        })
      );
      carData = carDataWithUrls;
    }
    handleResponse(res, 200, "Search Suggestions", true, { data: carData });
  } catch (err) {
    console.error("Error while searching suggestion", err);
    handleResponse(res, 500, "Internal server error", false);
  }
};
