/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["@distube/ytdl-core"],
  outputFileTracingIncludes: {
    "/api/full-stream": [
      "./node_modules/@distube/ytdl-core/dist/**/*",
      "./node_modules/@ffmpeg-installer/linux-x64/ffmpeg",
    ],
    "/api/video-download": [
      "./node_modules/@distube/ytdl-core/dist/**/*",
      "./node_modules/@ffmpeg-installer/linux-x64/ffmpeg",
    ],
    "/api/download": ["./node_modules/@ffmpeg-installer/linux-x64/ffmpeg"],
  },
};

module.exports = nextConfig;
