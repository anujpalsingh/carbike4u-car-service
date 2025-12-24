import { safePUTPresignedUrl } from "../../utils/s3.js";
import { handleResponse } from "../../utils/helpers.js";
import { v4 as uuidv4 } from "uuid";
import {
  UPLOAD_FOLDERS,
  ALLOWED_UPLOAD_TYPES,
} from "../../constants/constants.js";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export const generateUrl = async (req, res) => {
  try {
    // console.log("car req.body -> ",req.body);
    const { type = "", fileType, fileName, fileSize, isTemp = false } = req.body;

    if (fileSize > MAX_FILE_SIZE) {
      return handleResponse(res, 400, "File is too large!", false);
    }
    
    if (!ALLOWED_UPLOAD_TYPES.includes(type.toUpperCase())) {
      return handleResponse(res, 400, "Invalid Upload Type!", false);
    }

    // Get folder path safely from config
    const folder = isTemp
      ? UPLOAD_FOLDERS.TEMP
      : UPLOAD_FOLDERS[type.toUpperCase()];
    const keyName = `${folder}${Date.now()}-${uuidv4()}-${fileName}`;

    const uploadUrl = await safePUTPresignedUrl(keyName, fileType);

    handleResponse(res, 200, "Upload url generated.", true, {
      data: {
        uploadUrl,
        keyName,
      },
    });
  } catch (err) {
    console.error("Error getting signed url! - ", err);
    handleResponse(res, 500, "Internal Server Error!", false);
  }
};

// export const deleteUrl = async (req, res) => {
//   const { key } = req.body;
//   try {
//     await safeDeleteS3Object(key);
//     handleResponse(200, "File Deleted Successfully.", true);
//   } catch (err) {
//     console.error("Error while deleting Image!", err);
//     handleResponse(res, 500, "Internal Server Error!", false);
//   }
// };
