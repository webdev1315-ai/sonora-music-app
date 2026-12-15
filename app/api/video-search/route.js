import { Ytdl } from "@distube/ytdl-core";

const yt = new Ytdl();

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const limit = Math.min(25, Math.max(1, Number(searchParams.get("limit") || 25)));

  if (!query) {
    return Response.json({ error: "A search query is required" }, { status: 400 });
  }

  try {
    const videos = await yt.search(query, { limit });
    const results = videos
      .filter((video) => video.id && !video.isLive)
      .map((video) => ({
        id: video.id,
        title: video.title,
        artist: video.author?.name || "Unknown artist",
        duration: video.lengthSeconds || 0,
        thumbnail: video.thumbnails?.at(-1)?.url || video.thumbnails?.[0]?.url || "",
      }));
    return Response.json({ results });
  } catch (error) {
    console.error("Video search failed:", error);
    return Response.json({ error: "Video search failed" }, { status: 502 });
  }
}
