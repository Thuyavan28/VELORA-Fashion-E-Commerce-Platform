// VELORA launch film. A roughly eight-second cold launch, compressed on repeat
// openings. The reveal starts just before the curtain lifts so Home is already
// moving underneath it.
export type SplashMode = 'full' | 'quick';
export const SPLASH_DURATION = { full: 8300, quick: 2800 };
export const SPLASH_REVEAL_AT = 0.86;
export type Scene = { mode: SplashMode; ready: boolean; onReveal: () => void; onFinish: () => void };
export const SPLASH_REDUCED_DURATION = 1400;
