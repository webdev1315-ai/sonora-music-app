import { fetchCommonsFileInfos } from "../../../lib/commons-video";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const limit = Math.min(20, Math.max(1, Number(searchParams.get("limit") || 20)));

  if (!query) {
    return Response.json({ error: "A search query is required" }, { status: 400 });
  }

  try {
    const params = new URLSearchParams({
      q: `filetype:video ${query}`,
      limit: String(Math.min(40, limit * 2)),
    });
    const response = await fetch(`https://api.wikimedia.org/core/v1/commons/search/page?${params}`, {
      headers: {
        "User-Agent": "SonoraMusicApp/1.0 (https://github.com/webdev1315-ai/sonora-music-app)",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Commons search failed (${response.status})`);
    const payload = await response.json();

    const pages = (payload.pages || [])
      .filter((page) => page.key?.startsWith("File:") || page.title?.startsWith("File:"));
    const videos = await fetchCommonsFileInfos(pages.map((page) => page.title));
    const results = videos.filter(Boolean).slice(0, limit);
    return Response.json({ results });
  } catch (error) {
    console.error("Video search failed:", error);
    return Response.json({ error: "Video search failed" }, { status: 502 });
  }
}
