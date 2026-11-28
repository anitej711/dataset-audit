/// <reference types="vite/client" />

declare module "virtual:crests" {
  /** slug → file name in public/crests (built from the folder at dev/build time). */
  const crests: Record<string, string>;
  export default crests;
  /** Crests that are nearly all near-black: shown on a light plate. */
  export const dark: string[];
}

declare module "virtual:league-logos" {
  /** league slug → file name in public/leagues (built from the folder at dev/build time). */
  const logos: Record<string, string>;
  export default logos;
}
