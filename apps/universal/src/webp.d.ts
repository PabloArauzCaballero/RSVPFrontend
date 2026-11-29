/** Metro resolves an imported image to its asset source (a number on native, a URL on web); `Image` takes either. */
declare module "*.webp" {
  import type { ImageSourcePropType } from "react-native";
  const source: ImageSourcePropType;
  export default source;
}
