// Web authentication uses Secure HttpOnly cookies. Tokens never enter web storage.
export async function getCredentials(): Promise<{ accessToken: string; refreshToken: string } | null> { return null; }
export async function setCredentials(_pair: { accessToken: string; refreshToken: string }) {}
export async function clearCredentials() {}
