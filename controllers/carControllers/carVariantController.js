import CarVariant from "../../models/carVariant/CarVariant.js";
import {
  handleResponse,
  checkValidIdOrNot,
  getUrlToKeyArray,
  moveImagesFromTemp,
  deleteImages,
  seperateArray,
  createSlug,
  // updatePriceRange,
  updateCarSpecs,
} from "../../utils/helpers.js";
import {
  publishVariantCreated,
  publishVariantDeleted,
  publishVariantUpdate,
} from "../../events/publish/carPublish.js";
import { safeGetPresignedUrl } from "../../utils/s3.js";
import mongoose from "mongoose";
import Car from "../../models/carModel/CarModel.js";

export const addVariant = async (req, res) => {
  try {
    const {
      modelId,
      brandId,
      name,
      price,
      //carImages
      interiorImages = [],
      exteriorImages = [],
      mainImages = [],
      priceSpec = {},
      safetyFeatures,
      keySpecifications = {},
      // editionName,
      isSpecialEdition,
      // specialEditionDetails: { description = "", highlights = [], images = [] } = {} ,
      isSpecialEditionDetails = {},
      launchDate,
      evDetails = {},
      fuelEconomy = {},
      description,
      carFaqs = [],
    } = req.body;

    const slug = createSlug(name);

    const car = await Car.findById(modelId);
    if (!car) {
      return handleResponse(
        res,
        400,
        "Car with this modelId is not available!",
        false
      );
    }

    const existingVariant = await CarVariant.findOne({
      modelId: modelId,
      slug: slug,
    });

    if (existingVariant) {
      return handleResponse(
        res,
        409,
        "Variant with this name already exists for this model",
        false
      );
    }

    if (!modelId || !mongoose.Types.ObjectId.isValid(modelId)) {
      return handleResponse(res, 400, "Please provide valid modelId!", false);
    }

    const color = req.body.colours || [];

    const [mainResult, interiorResult, exteriorResult] = await Promise.all([
      moveImagesFromTemp(mainImages, "cars/main"),
      moveImagesFromTemp(interiorImages, "cars/interior"),
      moveImagesFromTemp(exteriorImages, "cars/exterior"),
    ]);

    const colorImages = color.map((c) => c.img).filter(Boolean); // only non-empty images
    const { movedKeys: colorMovedKeys = [], failedKeys: colorFailedKeys = [] } =
      await moveImagesFromTemp(colorImages, "cars/colors");

    let movedIndex = 0;
    const updatedColors = color.map((color) => {
      // Only update temp images that actually moved
      if (!color.img || !color.img.startsWith("temp")) return color;
      const newImgKey = colorMovedKeys[movedIndex++];
      if (!newImgKey) {
        // Move failed, skip updating
        return color;
      }
      return { ...color, img: newImgKey };
    });

    const createVariant = {
      modelId,
      brandId,
      name,
      slug,
      price,
      //carImages
      priceSpec,
      safetyFeatures,
      keySpecifications,
      // editionName,
      isSpecialEdition,
      isSpecialEditionDetails,
      launchDate,
      evDetails,
      fuelEconomy,
      colours: updatedColors || [],
      mainImages: mainResult.movedKeys,
      interiorImages: interiorResult.movedKeys,
      exteriorImages: exteriorResult.movedKeys,
      description,
      carFaqs,
    };

    const updateCarFields = {
      price: price,
      fuelType: keySpecifications.fuelType,
      transmission: keySpecifications.transmission,
      mileage: keySpecifications.mileage,
      engineDisplacement: keySpecifications.engineDisplacement,
      power: keySpecifications.maxPower,
      torque: keySpecifications.maxTorque,
      driveType: keySpecifications.driveType,
      groundClearance: keySpecifications.groundClearance,
      bootSpace: keySpecifications.bootSpace,

      range: evDetails?.range,
      chargingTimeAC: evDetails?.chargingTimeAC,
      chargingPowerAC: evDetails?.chargingPowerAC,
      socACfrom:evDetails?.socACfrom,
      socACto:evDetails?.socACto,
      chargingTimeDC: evDetails?.chargingTimeDC,
      chargingPowerDC: evDetails?.chargingPowerDC,
      socDCfrom:evDetails?.socDCfrom,
      socDCto:evDetails?.socDCto,
    };

    // const dealerVariantInfo = {
    //   // _id,
    //   name,
    //   brandId,
    //   price,
    //   fuelType:keySpecifications.fuelType,
    //   transmission:keySpecifications.transmission,
    //   mainImages,
    // };

    updateCarSpecs(car, updateCarFields);
    await car.save();

    const variant = await CarVariant.create(createVariant);
    if (variant) {
      publishVariantCreated(variant);
    }
    return handleResponse(
      res,
      201,
      "variant added successfully!",
      true,
      { data: variant },
      false
    );
  } catch (err) {
    console.error("Error while adding variant : ", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const getVariant = async (req, res) => {
  const { variantId } = req.params;
  if (!variantId || !mongoose.Types.ObjectId.isValid(variantId)) {
    return handleResponse(res, 400, "variantId is not correct!", false);
  }
  try {
    let variant = await CarVariant.findById(variantId);
    if (!variant) {
      return handleResponse(res, 400, "Variant not found with this Id!", false);
    } else {
      const variantObj = variant.toObject();
      if (variantObj.interiorImages.length > 0) {
        for (let i = 0; i < variantObj.interiorImages.length; i++) {
          variantObj.interiorImages[i] = await safeGetPresignedUrl(
            variantObj.interiorImages[i]
          );
        }
      }
      if (variantObj.exteriorImages.length > 0) {
        for (let i = 0; i < variantObj.exteriorImages.length; i++) {
          variantObj.exteriorImages[i] = await safeGetPresignedUrl(
            variantObj.exteriorImages[i]
          );
        }
      }
      if (variantObj.mainImages.length > 0) {
        for (let i = 0; i < variantObj.mainImages.length; i++) {
          variantObj.mainImages[i] = await safeGetPresignedUrl(
            variantObj.mainImages[i]
          );
        }
      }
      if (variantObj.colours.length > 0) {
        for (let i = 0; i < variantObj.colours.length; i++) {
          variantObj.colours[i].img = await safeGetPresignedUrl(
            variantObj.colours[i].img
          );
        }
      }
      variant = variantObj;
    }

    //do the image thing here.
    handleResponse(res, 200, "Successfully fetched the Variant!", true, {
      data: variant,
    });
  } catch (err) {
    console.error("Error while getting the Variant", err);
    handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const updateVariant = async (req, res) => {
  const { variantId } = req.params;
  if (!variantId || !mongoose.Types.ObjectId.isValid(variantId)) {
    return handleResponse(res, 400, "Not a valid VariantId!", false);
  }
  const {
    modelId,
    brandId,
    name,
    slug,
    price,
    priceSpec = {},
    safetyFeatures,
    keySpecifications = {},
    // editionName,
    isSpecialEdition,
    // specialEditionDetails: { description = "", highlights = [], images = [] } = {} ,
    isSpecialEditionDetails = {},
    launchDate,
    evDetails = {},
    fuelEconomy = {},
    description,
    carFaqs = [],
  } = req.body;
  try {
    const existingVariant = await CarVariant.findById(variantId);

    if (!existingVariant) {
      return handleResponse(res, 404, "Not found!", false);
    }

    const car = await Car.findById(existingVariant.modelId);
    if (!car) {
      return handleResponse(
        res,
        404,
        "Can't update the Variant as the Car doesn't exist.",
        false
      );
    }

    const updateCarFields = {
      price: price,
      fuelType: keySpecifications.fuelType,
      transmission: keySpecifications.transmission,
      mileage: keySpecifications.mileage,
      engineDisplacement: keySpecifications.engineDisplacement,
      power: keySpecifications.maxPower,
      torque: keySpecifications.maxTorque,
      driveType: keySpecifications.driveType,
      groundClearance: keySpecifications.groundClearance,      
      bootSpace: keySpecifications.bootSpace,

      range: evDetails?.range,
      chargingTimeAC: evDetails?.chargingTimeAC,
      chargingPowerAC: evDetails?.chargingPowerAC,
      socACfrom:evDetails?.socACfrom,
      socACto:evDetails?.socACto,
      chargingTimeDC: evDetails?.chargingTimeDC,
      chargingPowerDC: evDetails?.chargingPowerDC,
      socDCfrom:evDetails?.socDCfrom,
      socDCto:evDetails?.socDCto,
    };

    updateCarSpecs(car, updateCarFields);

    await car.save();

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
      ...existingVariant.mainImages.filter((img) =>
        keepMainImagesKey.includes(img)
      ), // keep old images that were not removed
      ...mainResult.movedKeys, // add new images
    ];

    const updatedInteriorImages = [
      ...existingVariant.interiorImages.filter((img) =>
        keepInteriorImagesKey.includes(img)
      ),
      ...mainInterior.movedKeys,
    ];

    const updatedExteriorImages = [
      ...existingVariant.exteriorImages.filter((img) =>
        keepExteriorImagesKey.includes(img)
      ),
      ...mainExterior.movedKeys,
    ];

    const deleteMainImages = existingVariant?.mainImages.filter(
      (img) => !keepMainImagesKey.includes(img)
    );
    const deleteInteriorImages = existingVariant?.interiorImages.filter(
      (img) => !keepInteriorImagesKey.includes(img)
    );
    const deleteExteriorImages = existingVariant?.exteriorImages.filter(
      (img) => !keepExteriorImagesKey.includes(img)
    );

    const newColours = req.body.colours || [];
    const colorImages = newColours.map((c) => c.img).filter(Boolean);
    const [movedColours, keepColours] = await seperateArray(colorImages);

    const { movedKeys: movedColorKeys = [], failedKeys } =
      await moveImagesFromTemp(movedColours, "cars/colors");

    const keepColoursKey = await getUrlToKeyArray(keepColours);

    // const remainingColours = existingVariant.colours.filter((oldColor) =>
    //   keepColoursKey.some((rem) => rem === oldColor.img)
    // );

    const deleteColours = existingVariant?.colours.filter(
      (color) => !keepColoursKey.some((rem) => rem === color.img)
    );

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

    const updateVariant = {
      modelId,
      brandId,
      name,
      slug,
      price,
      priceSpec,
      safetyFeatures,
      keySpecifications,
      isSpecialEdition,
      isSpecialEditionDetails,
      launchDate: launchDate ? launchDate : existingVariant?.launchDate,
      evDetails,
      fuelEconomy,
      colours: updatedColours || [],
      mainImages: updatedMainImages || [],
      interiorImages: updatedInteriorImages || [],
      exteriorImages: updatedExteriorImages || [],
      description,
      carFaqs,
    };

    const updatedVariant = await CarVariant.findByIdAndUpdate(
      variantId,
      { $set: updateVariant },
      { new: true }
    );
    publishVariantUpdate(updatedVariant);
    return handleResponse(res, 200, "Successfully updated the variant.", true, {
      data: updatedVariant,
    });
  } catch (err) {
    console.error("Error while updating Variant!", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const deleteVariant = async (req, res) => {
  const { variantId } = req.params;
  await checkValidIdOrNot(res, variantId);
  try {
    const variant = await CarVariant.findByIdAndDelete(variantId);
    if (!variant) {
      return handleResponse(
        res,
        404,
        "Not found the variant to delete!",
        false
      );
    }
    const interiorImages = variant.interiorImages || [];
    const exteriorImages = variant.exteriorImages || [];
    const mainImages = variant.mainImages || [];
    const colorImages = (variant.colours || [])
      .map((c) => c.img)
      .filter(Boolean);

    // delete all in parallel for speed
    await Promise.all([
      deleteImages(interiorImages),
      deleteImages(exteriorImages),
      deleteImages(mainImages),
      deleteImages(colorImages),
    ]);
    publishVariantDeleted(variant);

    return handleResponse(res, 200, "Successfully deleted the variant!", true);
  } catch (err) {
    console.error("Error while deleting the variant!", err);
    handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const getAllVariantAdminCar = async (req, res) => {
  const { modelId } = req.params;

  try {
    await checkValidIdOrNot(res, modelId);

    const car = await Car.findById(modelId);
    if (!car) {
      return handleResponse(res, 404, "Car not found!", false);
    }

    const variants = await CarVariant.find({ modelId });

    const variantsData = await Promise.all(
      variants.map(async (variant) => {
        const interiorImages = await Promise.all(
          (variant.interiorImages || []).map((img) => safeGetPresignedUrl(img))
        );

        const exteriorImages = await Promise.all(
          (variant.exteriorImages || []).map((img) => safeGetPresignedUrl(img))
        );

        const mainImages = await Promise.all(
          (variant.mainImages || []).map((img) => safeGetPresignedUrl(img))
        );

        const colours = await Promise.all(
          (variant.colours || []).map(async (color) => ({
            ...(color.toObject?.() ?? color),
            img: await safeGetPresignedUrl(color.img),
          }))
        );

        return {
          ...variant.toObject(),
          interiorImages,
          exteriorImages,
          mainImages,
          colours,
        };
      })
    );

    return handleResponse(res, 200, "Fetched variants successfully!", true, {
      data: variantsData,
    });
  } catch (err) {
    console.error("Error while getting variants:", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const getCarVariantsByCarId = async (req, res) => {
  const { carId } = req.params;
  if (!carId || !mongoose.Types.ObjectId.isValid(carId)) {
    return handleResponse(res, 400, "variantId is not correct!", false);
  }

  try {
    const pipeline = [
      {
        $match: {
          _id: new mongoose.Types.ObjectId(carId),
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
        $unwind: "$brand",
      },
      {
        $project: {
          _id: 1,
          modelName: 1,
          brand: 1,
        },
      },
    ];

    const carModel = await Car.aggregate(pipeline);

    if (!carModel[0]) {
      return handleResponse(res, 404, "Car not found", false);
    }

    carModel[0].brand.brandIcon = await safeGetPresignedUrl(
      carModel?.[0]?.brand?.brandIcon
    );

    let variants = await CarVariant.find({ modelId: carId });
    if (!variants?.length) {
      return handleResponse(res, 200, "No Variants found for this Car", false);
    } else {
      const mapped = variants?.map(async (variant) => {
        const variantObj = variant.toObject();
        if (variantObj.interiorImages.length > 0) {
          for (let i = 0; i < variantObj?.interiorImages?.length; i++) {
            variantObj.interiorImages[i] = await safeGetPresignedUrl(
              variantObj.interiorImages[i]
            );
          }
        }
        if (variantObj?.exteriorImages?.length > 0) {
          for (let i = 0; i < variantObj.exteriorImages.length; i++) {
            variantObj.exteriorImages[i] = await safeGetPresignedUrl(
              variantObj.exteriorImages[i]
            );
          }
        }
        if (variantObj?.mainImages?.length > 0) {
          for (let i = 0; i < variantObj.mainImages.length; i++) {
            variantObj.mainImages[i] = await safeGetPresignedUrl(
              variantObj.mainImages[i]
            );
          }
        }
        if (variantObj?.colours?.length > 0) {
          for (let i = 0; i < variantObj.colours.length; i++) {
            variantObj.colours[i].img = await safeGetPresignedUrl(
              variantObj.colours[i].img
            );
          }
        }
        return variantObj;
      });

      variants = await Promise.all(mapped);
    }

    return handleResponse(res, 200, "Successfully fetched the Variant!", true, {
      data: {
        variants,
        car: carModel[0],
      },
    });
  } catch (err) {
    console.error("Error while getting the Variant", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};
