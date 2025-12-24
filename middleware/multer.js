import multer, { memoryStorage } from "multer";

export const uploadCarImages = multer({
  storage: multer.memoryStorage(),
});

export const uploadBrandIcon = multer({
  storage: multer.memoryStorage(),
});
