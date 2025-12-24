import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  S3Client,
  GetObjectCommand,
  DeleteObjectCommand,
  PutObjectCommand
} from "@aws-sdk/client-s3";
import dotenv from "dotenv";

dotenv.config();

export const s3Client = new S3Client({
  region:
    process.env.NODE_ENV === "DEV"
      ? process.env.AWS_REGION_DEV
      : process.env.AWS_REGION,
  credentials: {
    accessKeyId:
      process.env.NODE_ENV === "DEV"
        ? process.env.AWS_ACCESS_KEY_ID_DEV
        : process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey:
      process.env.NODE_ENV === "DEV"
        ? process.env.AWS_SECRET_ACCESS_KEY_DEV
        : process.env.AWS_SECRET_ACCESS_KEY,
  },
});

export async function getPresignedUrl(key) {
  const command = new GetObjectCommand({
    Bucket:
      process.env.NODE_ENV === "DEV"
        ? process.env.AWS_BUCKET_NAME_DEV
        : process.env.AWS_BUCKET_NAME,
    Key: key,
  });
  return await getSignedUrl(s3Client, command, { expiresIn: 3600 }); // 1 hour
}

export const safeGetPresignedUrl = async (key) => {
  if (!key || typeof key !== "string" || key.trim() === "") return null;
  try {
    return await getPresignedUrl(key);
  } catch (err) {
    console.error(
      "Presigned URL generation failed for key:",
      key,
      "\nError:",
      err.message
    );
    return null; // fallback to null instead of crashing
  }
};

export const safeDeleteS3Object = async (key) => {
  if (!key || typeof key !== "string" || key.trim() === "") return; // skip invalid
  try {
    const delCmd = new DeleteObjectCommand({
      Bucket:
        process.env.NODE_ENV === "DEV"
          ? process.env.AWS_BUCKET_NAME_DEV
          : process.env.AWS_BUCKET_NAME,
      Key: key,
    });
    await s3Client.send(delCmd);
    // console.log(`Deleted from S3: ${key}`);
  } catch (err) {
    console.error(`Failed to delete key ${key}:`, err.message);
  }
};

export const safePUTPresignedUrl = async (key,contentType) => {
  if (!key || typeof key !== "string" || key.trim() === "") return null;
  try {
    const command = new PutObjectCommand({
      Bucket:process.env.NODE_ENV === "DEV"
        ? process.env.AWS_BUCKET_NAME_DEV
        : process.env.AWS_BUCKET_NAME,
      Key: key,
      ContentType: contentType,
    });

    return await getSignedUrl(s3Client, command, { expiresIn: 3600 });
  } catch (err) {
    console.error(
      "PUT Presigned URL generation failed for key:",
      key,
      "\nError:",
      err.message
    );
    return null;
  }
};
