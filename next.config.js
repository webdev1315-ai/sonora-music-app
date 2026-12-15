/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    "/api/full-stream": ["./node_modules/@distube/ytdl-core/dist/**/*"],
    "/api/video-download": ["./node_modules/@distube/ytdl-core/dist/**/*"],
  },
};

module.exports = nextConfig;
