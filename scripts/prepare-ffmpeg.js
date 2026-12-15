const { chmodSync } = require("node:fs");
const path = require("node:path");

if (process.platform === "linux") {
  chmodSync(
    path.join(
      process.cwd(),
      "node_modules",
      "@ffmpeg-installer",
      "linux-x64",
      "ffmpeg"
    ),
    0o755
  );
}
