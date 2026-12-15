import { spawn } from "node:child_process";
import { Readable } from "node:stream";
import { Quality, Ytdl } from "@distube/ytdl-core";
import { getFfmpegPath } from "../../../lib/ffmpeg";

const yt = new Ytdl();
const fullTrackCache = new Map();

async function convertToMp3(source) {
  const ffmpeg = spawn(getFfmpegPath(), [
    "-i", "pipe:0",
    "-vn",
    "-c:a", "libmp3lame",
    "-q:a", "2",
    "-f", "mp3",
    "pipe:1",
  ], { stdio: ["pipe", "pipe", "pipe"] });
  source.pipe(ffmpeg.stdin);
  const chunks = [];
  ffmpeg.stdout.on("data", (chunk) => chunks.push(chunk));
  await new Promise((resolve, reject) => {
    ffmpeg.on("error", reject);
    ffmpeg.on("close", (code) => code === 0 ? resolve() : reject(new Error("Audio conversion failed")));
  });
  return Buffer.concat(chunks);
}

async function createFullTrack(query) {
  const [video] = await yt.search(query, { limit: 1 });
  if (!video) throw new Error("Full track unavailable");
  const info = await yt.getInfo(video.url);
  const source = yt.download(info, {
    quality: Quality.HighestAudio,
    filter: { hasAudio: true, hasVideo: false },
  });
  return convertToMp3(source);
}

async function createPreviewTrack(previewUrl) {
  const url = new URL(previewUrl);
  const allowedHosts = ["audio-ssl.itunes.apple.com", "cdnt-preview.dzcdn.net"];
  if (!allowedHosts.includes(url.hostname)) throw new Error("Invalid preview URL");
  const upstream = await fetch(url, { redirect: "follow", cache: "no-store" });
  if (!upstream.ok || !upstream.body) throw new Error("Preview unavailable");
  return convertToMp3(Readable.fromWeb(upstream.body));
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const previewUrl = searchParams.get("url");
  if (!query) return Response.json({ error: "A search query is required" }, { status: 400 });

  try {
    let trackPromise = fullTrackCache.get(query);
    if (!trackPromise) {
      trackPromise = createFullTrack(query).catch(async (fullTrackError) => {
        if (!previewUrl) throw fullTrackError;
        return createPreviewTrack(previewUrl);
      });
      fullTrackCache.set(query, trackPromise);
      trackPromise.catch(() => fullTrackCache.delete(query));
    }
    const buffer = await trackPromise;
    const range = request.headers.get("range");
    let start = 0;
    let end = buffer.byteLength - 1;
    let status = 200;

    if (range?.startsWith("bytes=")) {
      const match = range.match(/^bytes=(\d*)-(\d*)$/);
      if (match) {
        start = match[1] ? Number(match[1]) : 0;
        end = match[2] ? Number(match[2]) : end;
        start = Math.max(0, Math.min(start, buffer.byteLength - 1));
        end = Math.max(start, Math.min(end, buffer.byteLength - 1));
        status = 206;
      }
    }

    return new Response(buffer.subarray(start, end + 1), {
      status,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(end - start + 1),
        "Cache-Control": "private, no-store",
        "Accept-Ranges": "bytes",
        ...(status === 206 ? { "Content-Range": `bytes ${start}-${end}/${buffer.byteLength}` } : {}),
      },
    });
  } catch (error) {
    console.error("Full track stream failed:", error);
    return Response.json({ error: "Full track unavailable" }, { status: 502 });
  }
}
