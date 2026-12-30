import { initAdTags } from "./ad-tags.js";
import { captureAndLoadAttribution } from "./tracking.js";

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    captureAndLoadAttribution();
    initAdTags();
  });
}
