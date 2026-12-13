import { createContext, useContext, type PropsWithChildren } from 'react';
import type { SplashMode } from '../components/launch/timeline';

const LaunchContext = createContext<{ revealed: boolean; mode: SplashMode }>({ revealed: true, mode: 'quick' });

export function LaunchProvider({ revealed, mode, children }: PropsWithChildren<{ revealed: boolean; mode: SplashMode }>) {
  return <LaunchContext.Provider value={{ revealed, mode }}>{children}</LaunchContext.Provider>;
}

export const useLaunch = () => useContext(LaunchContext);
