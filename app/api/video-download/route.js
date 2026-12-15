import { spawn } from "node:child_process";
import { Readable } from "node:stream";
import { Quality, Ytdl } from "@distube/ytdl-core";
import { getFfmpegPath } from "../../../lib/ffmpeg";

const yt = new Ytdl();

function validVideoId(id) {
  return /^[A-Za-z0-9_-]{11}$/.test(id);
}

function safeFilename(value) {
  return (value || "sonora-video").replace(/[<>:"/\\|?*\u0000-\u001F]/g, "").slice(0, 100);
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const name = safeFilename(searchParams.get("name"));

  if (!id || !validVideoId(id)) {
    return Response.json({ error: "Invalid video id" }, { status: 400 });
  }

  try {
    const info = await yt.getInfo(`https://youtu.be/${id}`);
    const videoStream = yt.download(info, {
      quality: Quality.HighestVideo,
      filter: { hasVideo: true, hasAudio: false, container: "mp4" },
    });
    const audioStream = yt.download(info, {
      quality: Quality.HighestAudio,
      filter: { hasAudio: true, hasVideo: false },
    });

    const ffmpeg = spawn(getFfmpegPath(), [
      "-i", "pipe:0",
      "-i", "pipe:3",
      "-map", "0:v:0",
      "-map", "1:a:0",
      "-c:v", "copy",
      "-c:a", "aac",
      "-movflags", "frag_keyframe+empty_moov",
      "-f", "mp4",
      "pipe:1",
    ], { stdio: ["pipe", "pipe", "pipe", "pipe"] });

    videoStream.pipe(ffmpeg.stdin);
    audioStream.pipe(ffmpeg.stdio[3]);
    ffmpeg.stderr.on("data", (chunk) => {
      const message = chunk.toString();
      if (message.includes("Error")) console.error("MP4 mux:", message);
    });

    return new Response(Readable.toWeb(ffmpeg.stdout), {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}.mp4`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("MP4 download failed:", error);
    return Response.json({ error: "MP4 download unavailable" }, { status: 502 });
  }
}
