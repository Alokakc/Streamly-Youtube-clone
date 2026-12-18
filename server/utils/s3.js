import dotenv from "dotenv";
import { S3Client } from "@aws-sdk/client-s3";

dotenv.config();

export const s3BucketName = process.env.S3_BUCKET_NAME;

// No credentials are passed here on purpose: the AWS SDK finds them itself
// (the "default credential provider chain"):
//   - on your laptop: AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY from server/.env
//   - on EC2: the instance's IAM role, so no access keys exist on the server at all
export const s3 = new S3Client({
  region: process.env.AWS_REGION,
});
