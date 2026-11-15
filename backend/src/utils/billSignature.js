import { createHmac, createSecretKey, timingSafeEqual } from "node:crypto";
import process from "node:process";

const CODE_PREFIX = "SPX1";
const TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const signingKey = () => {
  const secret = process.env.BILL_SIGNING_SECRET || process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("BILL_SIGNING_SECRET or JWT_SECRET must contain at least 32 characters");
  }
  return createSecretKey(Buffer.from(secret, "utf8"));
};

const signatureFor = (verificationToken) =>
  createHmac("sha256", signingKey())
    .update(`${CODE_PREFIX}:${verificationToken.toLowerCase()}`, "utf8")
    .digest("base64url");

export const createBillVerificationCode = (verificationToken) => {
  if (!TOKEN_PATTERN.test(verificationToken)) {
    throw new Error("Bill verification token is invalid");
  }
  return `${CODE_PREFIX}.${verificationToken.toLowerCase()}.${signatureFor(verificationToken)}`;
};

export const verifyBillVerificationCode = (code) => {
  if (typeof code !== "string") return null;
  const parts = code.trim().split(".");
  if (parts.length !== 3 || parts[0] !== CODE_PREFIX || !TOKEN_PATTERN.test(parts[1])) {
    return null;
  }

  const supplied = Buffer.from(parts[2], "base64url");
  const expected = Buffer.from(signatureFor(parts[1]), "base64url");
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return null;
  }

  return parts[1].toLowerCase();
};
