export const ROLES = {
  USER:"user",
  ADMIN:"ADMIN",
  DEALER:"dealer",
};

export const allowedRolesForDealer = ["admin","dealer"];

export const UPLOAD_FOLDERS = {
  CAR: "cars/",
  VARIANT: "variants/",
  COLOR: "colors/",
  BRAND: "brands/",
  TEMP:"temp/"
};


export const ALLOWED_UPLOAD_TYPES = Object.keys(UPLOAD_FOLDERS); 
// ["CAR", "VARIANT", "COLOR", "BRAND", "TEMP"]