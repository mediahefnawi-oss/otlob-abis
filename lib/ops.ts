/**
 * The new courier and shop screens. On only when the owner opens the «opsNew» switch in the panel.
 * EXPO_PUBLIC_OPS_DEMO is a build-time only flag used to build the preview copy for the screenshots;
 * it is never set for the real builds, so a production build always follows the owner's switch.
 */
export const opsNewOn = (features?: Record<string, boolean> | null) => !!features?.opsNew || process.env.EXPO_PUBLIC_OPS_DEMO === '1';
