export interface TokenPair {
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
}
export interface EncryptedData {
    encrypted: string;
    version: number;
}
