import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';

const ENCRYPTION_PREFIX = 'v1:';
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;

function deriveEncryptionKey(secretOverride?: string): Buffer {
  const rawSecret =
    secretOverride ??
    process.env.TOKEN_ENCRYPTION_SECRET ??
    process.env.JWT_SECRET ??
    'dev-fallback-token-encryption-secret-change-in-prod';

  if (
    process.env.NODE_ENV === 'production' &&
    !secretOverride &&
    !process.env.TOKEN_ENCRYPTION_SECRET
  ) {
    throw new Error(
      'TOKEN_ENCRYPTION_SECRET must be configured in production.',
    );
  }

  return createHash('sha256').update(rawSecret, 'utf8').digest();
}

/**
 * Encrypts a sensitive token string using AES-256-GCM with a random 96-bit IV.
 * Output format: `v1:<iv_b64url>:<authTag_b64url>:<ciphertext_b64url>`
 */
export function encryptToken(
  plaintext: string,
  secretOverride?: string,
): string {
  if (!plaintext) {
    throw new Error('Cannot encrypt an empty token.');
  }

  const key = deriveEncryptionKey(secretOverride);
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${ENCRYPTION_PREFIX}${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

/**
 * Decrypts a token encrypted by `encryptToken`.
 * Returns null if the ciphertext is malformed, tampered with, or encrypted with a different key.
 */
export function decryptToken(
  ciphertextPayload: string | undefined | null,
  secretOverride?: string,
): string | null {
  if (!ciphertextPayload || !ciphertextPayload.startsWith(ENCRYPTION_PREFIX)) {
    return null;
  }

  const parts = ciphertextPayload.slice(ENCRYPTION_PREFIX.length).split(':');
  if (parts.length !== 3) {
    return null;
  }

  const [ivB64, authTagB64, dataB64] = parts;
  if (!ivB64 || !authTagB64 || !dataB64) {
    return null;
  }

  try {
    const key = deriveEncryptionKey(secretOverride);
    const iv = Buffer.from(ivB64, 'base64url');
    const authTag = Buffer.from(authTagB64, 'base64url');
    const encryptedData = Buffer.from(dataB64, 'base64url');

    if (
      iv.length !== IV_LENGTH_BYTES ||
      authTag.length !== AUTH_TAG_LENGTH_BYTES
    ) {
      return null;
    }

    const decipher = createDecipheriv('aes-256-gcm', key, iv, {
      authTagLength: AUTH_TAG_LENGTH_BYTES,
    });
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(encryptedData),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}
