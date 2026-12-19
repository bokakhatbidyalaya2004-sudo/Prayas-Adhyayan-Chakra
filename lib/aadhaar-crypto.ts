import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function getAadhaarEncryptionKey(): Buffer | null {
  const configuredKey = process.env.ADMISSIONS_ENCRYPTION_KEY;
  if (!configuredKey) return null;
  const key = Buffer.from(configuredKey, "base64");
  return key.length === 32 ? key : null;
}

export function encryptAadhaar(value: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptAadhaar(value: string, key: Buffer): string {
  const [version, encodedIv, encodedTag, encodedData, ...extra] = value.split(":");
  if (version !== "v1" || !encodedIv || !encodedTag || !encodedData || extra.length) {
    throw new Error("Stored Aadhaar encryption data is invalid.");
  }
  const iv = Buffer.from(encodedIv, "base64");
  const authTag = Buffer.from(encodedTag, "base64");
  const encrypted = Buffer.from(encodedData, "base64");
  if (iv.length !== 12 || authTag.length !== 16 || encrypted.length === 0) {
    throw new Error("Stored Aadhaar encryption data is invalid.");
  }

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  if (!/^\d{12}$/.test(decrypted)) throw new Error("Stored Aadhaar value is invalid.");
  return decrypted;
}
