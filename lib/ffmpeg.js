import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);

export function getFfmpegPath() {
  if (process.platform === "linux") {
    const packageJson = require.resolve("@ffmpeg-installer/linux-x64/package.json");
    const linuxBinary = path.join(path.dirname(packageJson), "ffmpeg");
    if (existsSync(linuxBinary)) return linuxBinary;
  }

  const localBinary = path.join(
    process.cwd(),
    "node_modules",
    "ffmpeg-static",
    process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"
  );
  if (existsSync(localBinary)) return localBinary;
  throw new Error("FFmpeg binary unavailable");
}
