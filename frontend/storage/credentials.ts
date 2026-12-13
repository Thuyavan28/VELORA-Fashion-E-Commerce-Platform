import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEY = 'velora.credentials';

// expo-secure-store has no web implementation. The browser build keeps the
// session in localStorage so web previews can sign in; native builds continue
// to use the encrypted keychain/keystore.
const isWeb = Platform.OS === 'web';
const webStorage = () => (typeof window === 'undefined' ? null : window.localStorage);

export async function getCredentials(): Promise<{ accessToken: string; refreshToken: string } | null> {
  try {
    const raw = isWeb ? webStorage()?.getItem(KEY) ?? null : await SecureStore.getItemAsync(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function setCredentials(pair: { accessToken: string; refreshToken: string }) {
  const raw = JSON.stringify(pair);
  if (isWeb) webStorage()?.setItem(KEY, raw);
  else await SecureStore.setItemAsync(KEY, raw);
}

export async function clearCredentials() {
  if (isWeb) webStorage()?.removeItem(KEY);
  else await SecureStore.deleteItemAsync(KEY);
}
