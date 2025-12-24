import { Brand } from "../../models/brandModel/BrandModel.js";
import {
  handleResponse,
  moveImagesFromTemp,
  getS3KeyFromUrl,
  createSlug,
} from "../../utils/helpers.js";
import {
  safeGetPresignedUrl,
  safeDeleteS3Object,
} from "../../utils/s3.js";
import Car from "../../models/carModel/CarModel.js";

export const addCarBrands = async (req, res) => {
  try {
    const { brandName, brandIcon:brandKey } = await req.body;

    const slug = createSlug(brandName);

    const passArray = [];
    passArray.push(brandKey);
    const { movedKeys, failedKeys } = await moveImagesFromTemp(
      passArray,
      "brand/"
    );

    let key;
    if (movedKeys.length > 0) {
      key = movedKeys[0];
    }
    if (failedKeys.length > 0) {
      key = "";
    }

    if (!brandName || !slug) {
      return handleResponse(res, 400, "All fields are required", false);
    }

    const brand = await Brand.findOne({ slug: slug });

    if (brand) {
      return handleResponse(res, 400, "Brand already exists", false);
    }

    const newBrand = await Brand.create({
      slug: slug,
      brandName,
      brandIcon: key,
    });

    if (!newBrand) {
      return handleResponse(
        res,
        400,
        "Could not add the brand, please try again",
        false
      );
    }

    return handleResponse(res, 201, "New Brand Added Successfully", true, {
      data: newBrand,
    });
  } catch (error) {
    console.error("Error in POST brands:", error);
    return handleResponse(res, 500);
  }
};

export const updateCarBrand = async (req, res) => {
  try {
    const id = req.params.id;
    const { brandName, brandIcon:brandKey } = req.body;

    const brand = await Brand.findById(id);
    if (!brand) {
      return handleResponse(res, 404, "Brand not found", false);
    }

    let key = "";

    if (brandKey === "") {
      key = "";
    } else if (brandKey.split("/")[0] === "temp") {
      const { movedKeys, } = await moveImagesFromTemp(
        [brandKey],
        "brands/"
      );
      key = movedKeys.length > 0 ? movedKeys[0] : "";
    } else {
      key = await getS3KeyFromUrl(brandKey);
    }

    const payload = {};
    if (brandName) payload.brandName = brandName;
    if (key) payload.brandIcon = key;

    const updatedBrand = await Brand.findOneAndUpdate({ _id: id }, payload, {
      new: true,
    });

    if (!updatedBrand) {
      return handleResponse(res, 404, "Brand not found", false);
    }

    return handleResponse(res, 200, "Brand updated successfully", true, {
      data: updatedBrand,
    });
  } catch (error) {
    console.log("Error", error);
    return handleResponse(res, 500);
  }
};

export const deleteCarBrand = async (req, res) => {
  try {
    const id = req.params.id;

    const brand = await Brand.findById(id);

    if (!brand) {
      return handleResponse(res, 404, "Brand not found", false);
    }

    if (brand.brandIcon) {
      await safeDeleteS3Object(brand.brandIcon);
    }

    await Brand.deleteOne({ _id: id });

    return handleResponse(res, 200, "Brand deleted successfully", true);
  } catch (error) {
    console.log("Error", error);
    return handleResponse(res, 500);
  }
};

export const getAllCarBrands = async (req, res) => {
  try {
    const brands = await Brand.find({}, { __v: 0, createdAt: 0, updatedAt: 0 });
    console.log("brands data -> ",brands);

    if (!brands.length) {
      return handleResponse(res, 200, "No Data Found", false, { data: [] });
    }

    await Promise.all(
      brands.map(async (brand) => {
        brand.brandIcon = await safeGetPresignedUrl(brand.brandIcon);
      })
    );

    return handleResponse(res, 200, "Brands fetched successfully", true, {
      data: brands,
    });
  } catch (error) {
    console.log("Error", error);
    return handleResponse(res, 500);
  }
};

export const getBrandCars = async (req, res) => {
  try {
    const { brandSlug } = req.params;

    const brandData = await Brand.findOne({ slug: brandSlug });

    if (!brandData) {
      return handleResponse(res, 404, "Brand Not Found", false);
    }

    let carData = await Car.find(
      { brandId: brandData._id },
      { __v: 0, createdAt: 0, updatedAt: 0 }
    );

    if (!carData.length) {
      return handleResponse(res, 200, "No Data Found", false, { data: [] });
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

    brandData.brandIcon = await safeGetPresignedUrl(brandData.brandIcon);

    return handleResponse(res, 200, "Brand Cars fetched successfully", true, {
      data: { carData, brandData },
    });
  } catch (error) {
    console.log("Error", error);
    return handleResponse(res, 500);
  }
};

export const getCarsByBrandId = async (req, res) => {
  try {
    const { brandId } = req.params;
    const { mainImages, exteriorImages } = req.query;

    if (mainImages > 5 || exteriorImages > 5) {
      return handleResponse(
        res,
        400,
        "query values for mainImages or exteriorImages is too high",
        false
      );
    }

    const brandData = await Brand.findOne({ _id: brandId });

    if (!brandData) {
      return handleResponse(res, 404, "Brand Not Found", false);
    }

    const projectPayload = {
      _id: 1,
      modelName: 1,
      slug: 1,
      brandSlug: 1,
      brandId: 1,
      isElectric: 1,
    };

    if (mainImages) {
      projectPayload.mainImages = 1;
    }

    if (exteriorImages) {
      projectPayload.exteriorImages = 1;
    }

    const carData = await Car.find({ brandId: brandId }, projectPayload);

    if (!carData.length) {
      return handleResponse(res, 200, "No Data Found", false, { data: [] });
    }

    const carDataWithUrls = await Promise.all(
      carData.map(async (car) => {
        const mainImagesArray = [];

        if (car.mainImages) {
          for (let i = 0; i < mainImages; i++) {
            mainImagesArray[i] = await safeGetPresignedUrl(car.mainImages[i]);
          };
        };

        if (mainImagesArray?.length) {
          car.mainImages = mainImagesArray;
        };

        const exteriorImagesArray = [];

        if (car.exteriorImages) {
          for (let i = 0; i < exteriorImages; i++) {
            exteriorImagesArray[i] = await safeGetPresignedUrl(
              car.exteriorImages[i]
            );
          };
        };

        if (exteriorImages?.length) {
          car.exteriorImages = exteriorImagesArray;
        };

        return car;
      })
    );

    return handleResponse(res, 200, "Brand Cars fetched successfully", true, {
      data: carDataWithUrls,
    });
  } catch (error) {
    console.log("Error", error);
    return handleResponse(res, 500);
  }
};
