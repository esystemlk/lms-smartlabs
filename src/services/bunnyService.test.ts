// Self-check: which file the download picks. Run: npx tsx --env-file=.env.local src/services/bunnyService.test.ts
import assert from "node:assert/strict";
import { pickDownloadFile } from "./bunnyService";

assert.equal(pickDownloadFile({ hasMP4Fallback: true, availableResolutions: "240p,720p,480p" }), "play_720p.mp4");
assert.equal(pickDownloadFile({ hasMP4Fallback: true, availableResolutions: "480p,2160p" }), "play_480p.mp4"); // no MP4 above 1080p
assert.equal(pickDownloadFile({ hasMP4Fallback: false, hasOriginal: true, availableResolutions: "720p" }), "original");
assert.equal(pickDownloadFile({ hasMP4Fallback: false, hasOriginal: false, availableResolutions: "720p" }), "");
console.log("bunny download: ok");
process.exit(0);
