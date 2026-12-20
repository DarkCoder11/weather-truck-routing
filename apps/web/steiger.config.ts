import fsd from "@feature-sliced/steiger-plugin";
import { defineConfig } from "steiger";

export default defineConfig([
  ...fsd.configs.recommended,
  {
    // The app is one page, so most slices are used once. They still mark clear boundaries.
    rules: { "fsd/insignificant-slice": "off" },
  },
]);
