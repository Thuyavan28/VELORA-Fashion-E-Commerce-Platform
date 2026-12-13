import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = '@app/launch_at';
const QUICK_WINDOW = 30 * 60 * 1000;

export type LaunchMode = 'full' | 'quick';

// A cold install gets the complete cinematic reveal. Reloads during the same
// working session use a condensed transition so development and repeat opens
// never feel slow. A corrupt or missing timestamp always falls back to full.
export async function takeLaunchMode(): Promise<LaunchMode> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const previous = raw ? Number(raw) : NaN;
    const now = Date.now();
    await AsyncStorage.setItem(KEY, String(now));
    const recent = Number.isFinite(previous) && previous <= now && now - previous < QUICK_WINDOW;
    return recent ? 'quick' : 'full';
  } catch {
    return 'full';
  }
}
