import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

function validTrackId(id) {
  return /^[A-Za-z0-9_-]+$/.test(id) && id.length <= 100;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const source = searchParams.get("source") || "audius";
  const previewUrl = searchParams.get("url");

  if (source === "itunes") {
    if (!previewUrl) return Response.json({ error: "Invalid preview URL" }, { status: 400 });
    try {
      const url = new URL(previewUrl);
      if (url.hostname !== "audio-ssl.itunes.apple.com") {
        return Response.json({ error: "Invalid preview URL" }, { status: 400 });
      }
      const upstream = await fetch(url, { redirect: "follow", cache: "no-store" });
      if (!upstream.ok || !upstream.body) throw new Error("Preview unavailable");
      const ffmpegPath = path.join(
        process.cwd(),
        "node_modules",
        "ffmpeg-static",
        process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"
      );
      if (!existsSync(ffmpegPath)) throw new Error("Audio encoder unavailable");

      const ffmpeg = spawn(ffmpegPath, [
        "-i", "pipe:0",
        "-vn",
        "-c:a", "libmp3lame",
        "-q:a", "2",
        "-f", "mp3",
        "pipe:1",
      ], { stdio: ["pipe", "pipe", "pipe"] });
      Readable.fromWeb(upstream.body).pipe(ffmpeg.stdin);
      const chunks = [];
      ffmpeg.stdout.on("data", (chunk) => chunks.push(chunk));
      await new Promise((resolve, reject) => {
        ffmpeg.on("error", reject);
        ffmpeg.on("close", (code) => code === 0 ? resolve() : reject(new Error("Audio conversion failed")));
      });
      const buffer = Buffer.concat(chunks);

      return new Response(buffer, {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Length": String(buffer.byteLength),
          "Cache-Control": "private, no-store",
          "Accept-Ranges": "bytes",
        },
      });
    } catch {
      return Response.json({ error: "Preview unavailable" }, { status: 502 });
    }
  }

  if (!id || !validTrackId(id)) {
    return Response.json({ error: "Invalid track id" }, { status: 400 });
  }

  try {
    const upstream = await fetch(
      `https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=sonora`,
      { redirect: "follow", cache: "no-store" }
    );
    if (!upstream.ok || !upstream.body) throw new Error("Audio unavailable");
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "audio/mpeg",
        "Cache-Control": "private, max-age=3600",
        "Accept-Ranges": "bytes",
      },
    });
  } catch {
    return Response.json({ error: "Audio unavailable" }, { status: 502 });
  }
}
