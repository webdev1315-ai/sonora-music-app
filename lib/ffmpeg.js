import { existsSync } from "node:fs";
import path from "node:path";

export function getFfmpegPath() {
  if (process.platform === "linux") {
    const linuxBinary = path.join(
      process.cwd(),
      "node_modules",
      "@ffmpeg-installer",
      "linux-x64",
      "ffmpeg"
    );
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
