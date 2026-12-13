import { useLayoutEffect, useRef, type PropsWithChildren } from 'react';
import { View, type ViewStyle, type StyleProp } from 'react-native';
import { gsap } from 'gsap';
import { useReducedMotion } from 'react-native-reanimated';
import { useLaunch } from '../../context/LaunchContext';

export function HomeScreenTransition({
  children,
  delay = 0,
  style,
}: PropsWithChildren<{ delay?: number; style?: StyleProp<ViewStyle> }>) {
  const { revealed } = useLaunch();
  const reduced = useReducedMotion();
  const root = useRef<React.ElementRef<typeof View>>(null);
  useLayoutEffect(() => {
    const node = root.current as unknown as HTMLElement | null;
    if (!node || reduced || !revealed || typeof IntersectionObserver === 'undefined') return;
    const transition = gsap.fromTo(
      node,
      { y: 14, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.46,
        ease: 'power3.out',
        delay: delay / 1000,
        paused: true,
        clearProps: 'opacity,transform',
      },
    );
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          transition.play();
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px 50px 0px' },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      transition.revert();
    };
  }, [revealed, reduced, delay]);
  return (
    <View ref={root} style={style}>
      {children}
    </View>
  );
}
export const HomeFade = HomeScreenTransition;
