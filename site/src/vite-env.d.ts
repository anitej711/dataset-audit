/// <reference types="vite/client" />

declare module "virtual:crests" {
  /** slug → file name in public/crests (built from the folder at dev/build time). */
  const crests: Record<string, string>;
  export default crests;
}
