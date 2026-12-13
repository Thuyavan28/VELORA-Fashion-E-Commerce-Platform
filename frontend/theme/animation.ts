// One motion language for the storefront.
// Premium archetype: restrained distances, decelerating entrances and a
// single spring family for touch feedback. Durations are intentionally
// short for controls and longer only for scene-level reveals.
export const animation = {
  duration: {
    micro: 110,
    press: 160,
    quick: 220,
    standard: 320,
    reveal: 460,
    hero: 5200,
  },
  easing: {
    // Fast start, soft landing. Used for every entrance.
    enter: [0.22, 1, 0.36, 1] as const,
    // Symmetric, on-screen movement.
    standard: [0.4, 0, 0.2, 1] as const,
    // Gentle departure.
    exit: [0.4, 0, 1, 1] as const,
  },
  spring: {
    press: { damping: 20, stiffness: 420, mass: 0.7 },
    settle: { damping: 17, stiffness: 240, mass: 0.8 },
    pop: { damping: 12, stiffness: 260, mass: 0.6 },
    // Used for shared-layout travel such as the tab indicator.
    slide: { damping: 22, stiffness: 190, mass: 0.9 },
  },
  distance: {
    card: 14,
    section: 18,
  },
} as const;
