import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let s3: S3Client | undefined;
let bucket: string | undefined;

function getClient(): { client: S3Client; bucket: string } {
  if (!s3 || !bucket) {
    const endpoint = process.env.B2_ENDPOINT;
    const region = process.env.B2_REGION;
    const accessKeyId = process.env.B2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.B2_APPLICATION_KEY;
    const bucketName = process.env.B2_BUCKET;
    if (!endpoint || !region || !accessKeyId || !secretAccessKey || !bucketName) {
      throw new Error("B2 configuration incomplete (B2_ENDPOINT, B2_REGION, B2_ACCESS_KEY_ID, B2_APPLICATION_KEY, B2_BUCKET)");
    }
    s3 = new S3Client({
      endpoint,
      region,
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
    });
    bucket = bucketName;
  }
  return { client: s3, bucket };
}

export async function createUploadUrl(key: string, contentType: string, size: number, expiresIn = 300): Promise<string> {
  const { client, bucket: bucketName } = getClient();
  return getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      ContentType: contentType,
      ContentLength: size,
    }),
    { expiresIn },
  );
}

export async function createDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
  const { client, bucket: bucketName } = getClient();
  const { GetObjectCommand } = await import("@aws-sdk/client-s3");
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: bucketName, Key: key }),
    { expiresIn },
  );
}
