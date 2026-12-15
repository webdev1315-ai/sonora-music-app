import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

function validTrackId(id) {
  return /^[A-Za-z0-9_-]+$/.test(id) && id.length <= 100;
}

function safeFilename(value) {
  return (value || "sonora-track").replace(/[<>:"/\\|?*\u0000-\u001F]/g, "").slice(0, 100);
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const name = safeFilename(searchParams.get("name"));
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
      if (!upstream.ok || !upstream.body) throw new Error("Download unavailable");
      const ffmpegPath = path.join(
        process.cwd(),
        "node_modules",
        "ffmpeg-static",
        process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"
      );
      if (!existsSync(ffmpegPath)) {
        return Response.json({ error: "MP3 encoder unavailable" }, { status: 500 });
      }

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
      ffmpeg.stderr.on("data", (chunk) => {
        const message = chunk.toString();
        if (message.includes("Error")) console.error("MP3 conversion:", message);
      });
      await new Promise((resolve, reject) => {
        ffmpeg.on("error", reject);
        ffmpeg.on("close", (code) => code === 0 ? resolve() : reject(new Error("MP3 conversion failed")));
      });
      const buffer = Buffer.concat(chunks);

      return new Response(buffer, {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Length": String(buffer.byteLength),
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}.mp3`,
          "Cache-Control": "private, no-store",
        },
      });
    } catch {
      return Response.json({ error: "Download unavailable" }, { status: 502 });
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
    if (!upstream.ok || !upstream.body) throw new Error("Download unavailable");
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "audio/mpeg",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}.mp3`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return Response.json({ error: "Download unavailable" }, { status: 502 });
  }
}
