# VELORA storefront

The reference screenshots capture the original product. The updated interface keeps the wordmark, Outfit and Inter typography, search, category navigation and five shopping destinations. Photography and solid surfaces carry the design.

## Visual system

| Role | Light | Dark |
| --- | --- | --- |
| Background | #FFFFFF | #000000 |
| Primary brand | #329DD2 | #329DD2 |
| Checkout accent | #FF4C2B | #FF4C2B |
| Card background | #F8FAFC | #121212 |
| Primary text | #111827 | #F9FAFB |
| Secondary text | #64748B | #A1A1AA |
| Borders | #E2E8F0 | #27272A |
| Input background | #F1F5F9 | #18181B |
| Success | #16A34A | #4ADE80 |
| Warning | #D97706 | #FBBF24 |
| Error | #DC2626 | #F87171 |

The palette in `frontend/theme/palette.json` feeds the app theme, Expo startup and NativeWind. The launch screen, active controls and brand details use the shared blue. Primary actions and badges use darker fills for white labels. Secondary actions use slate in light mode and charcoal in dark mode. Checkout accents and the two active bag actions use #FF4C2B with black labels. Collection captions use the primary button blue in light mode and charcoal in dark mode. Profile navigation uses pale cards and blue icons in light mode. Outfit sets the brand and headings. Inter handles body text, captions, prices and controls.

## Layout and motion

- Shared gutters and card widths support two columns below 680 px, three up to 959 px, four up to 1279 px and five above. Wide screens switch to a top navigation at 960 px. Forms and account pages use narrower reading widths.
- Startup restores preferences, fonts and credentials together. The cold launch runs 8.3 s: a thin V draws itself, fills with a white and blue metal gradient, takes one reflective sweep, then the Outfit wordmark and Inter tagline stagger over a blue and neutral atmosphere. Home is revealed at 86% and the film lifts away over roughly 1.2 s. Repeat opens within 30 minutes run the same choreography in 2.8 s. The application holds the settled lockup if session restoration needs longer. Reduced motion holds the lockup for 1.4 s with no travel and disables automatic campaign playback by default.
- Web uses GSAP in the web-only Home transition and reveal helpers. The launch clock and native surfaces use Reanimated. Campaign images fill the banner, with white copy over a solid translucent shade. Swipe to switch collections, or tap the photo to pause or resume the 5.1-second campaign timer. The timer suspends on interaction, loss of route focus or backgrounding.
- Quick view, filtering, size changes and order requests use the same sheet component. It opens from the bottom below 768 px and centres above that breakpoint. The payment frame is centred independently of the exit confirmation. Compact payment panels retain their intrinsic size and larger forms fit within the viewport. Simple successes use transient announcements.

## Public product preview

Open `/product/<active MongoDB product ID>` while signed out. Preview shows the item and a sign-in action. Shopping routes require authentication. A preview writes the product and timestamp to AsyncStorage. Repeated IDs keep their newest timestamp. Login or signup returns to that product, and the sync service posts up to 50 unique records to `/activity/merge`. Local history is removed after a successful upload. The latest 20 appear under Recently viewed. Continue shopping excludes qualifying purchases. The legacy local bag merge remains available for upgrades.

See [verification status](../TASK_STATUS.md) and [asset provenance](ASSETS.md).
