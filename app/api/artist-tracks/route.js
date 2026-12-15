function validArtistId(id) {
  return /^[A-Za-z0-9_-]+$/.test(id) && id.length <= 100;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const source = searchParams.get("source") || "audius";
  if (!id || !validArtistId(id)) {
    return Response.json({ error: "Invalid artist id" }, { status: 400 });
  }

  try {
    if (source === "deezer") {
      const upstream = await fetch(
        `https://api.deezer.com/artist/${encodeURIComponent(id)}/top?limit=50`,
        { headers: { Accept: "application/json" }, cache: "no-store" }
      );
      if (!upstream.ok) throw new Error("Artist tracks unavailable");
      const payload = await upstream.json();
      const results = (payload.data || [])
        .filter((track) => track.preview)
        .map((track) => ({
          id: `deezer-${track.id}`,
          title: track.title,
          artist: track.artist?.name || "Unknown artist",
          genre: track.album?.title || "Deezer",
          duration: track.duration || 0,
          artwork: track.album?.cover_medium || track.artist?.picture_medium || "",
          liked: false,
          source: "deezer",
          streamUrl: track.preview,
          fullQuery: `${track.title} ${track.artist?.name || ""}`,
          preview: true,
        }));
      return Response.json({ results });
    }

    if (source === "itunes") {
      const upstream = await fetch(
        `https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&entity=song&limit=50`,
        { headers: { Accept: "application/json" }, cache: "no-store" }
      );
      if (!upstream.ok) throw new Error("Artist tracks unavailable");
      const payload = await upstream.json();
      const results = (payload.results || [])
        .filter((track) => track.wrapperType === "track" && track.previewUrl)
        .map((track) => ({
          id: `itunes-${track.trackId}`,
          title: track.trackName,
          artist: track.artistName,
          genre: track.primaryGenreName || "Music",
          duration: Math.round((track.trackTimeMillis || 0) / 1000),
          artwork: track.artworkUrl100 || "",
          liked: false,
          source: "itunes",
          streamUrl: track.previewUrl,
          preview: true,
        }));
      return Response.json({ results });
    }

    const upstream = await fetch(
      `https://api.audius.co/v1/users/${encodeURIComponent(id)}/tracks?app_name=sonora&limit=50`,
      { headers: { Accept: "application/json" }, cache: "no-store" }
    );
    if (!upstream.ok) throw new Error("Artist tracks unavailable");
    const payload = await upstream.json();
    const results = (payload.data || [])
      .filter((track) => track.is_streamable)
      .map((track) => ({
        id: String(track.id),
        title: track.title,
        artist: track.user?.name || track.user?.handle || "Unknown artist",
        genre: track.genre || "Audius",
        duration: track.duration || 0,
        artwork: track.artwork?.["480x480"] || track.artwork?.["150x150"] || "",
        liked: false,
      }));
    return Response.json({ results });
  } catch {
    return Response.json({ error: "Artist tracks unavailable" }, { status: 502 });
  }
}
