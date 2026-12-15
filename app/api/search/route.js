export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 25)));

  if (!query) {
    return Response.json({ error: "A search query is required" }, { status: 400 });
  }

  try {
    const [trackResponse, artistResponse, itunesTrackResponse, itunesArtistResponse, deezerTrackResponse, deezerArtistResponse] = await Promise.allSettled([
      fetch(
        `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=sonora&limit=${limit}`,
        { headers: { Accept: "application/json" }, cache: "no-store" }
      ),
      fetch(
        `https://api.audius.co/v1/users/search?query=${encodeURIComponent(query)}&app_name=sonora&limit=${limit}`,
        { headers: { Accept: "application/json" }, cache: "no-store" }
      ),
      fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=${limit}`,
        { headers: { Accept: "application/json" }, cache: "no-store" }
      ),
      fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=musicArtist&attribute=artistTerm&limit=${limit}`,
        { headers: { Accept: "application/json" }, cache: "no-store" }
      ),
      fetch(
        `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=${limit}`,
        { headers: { Accept: "application/json" }, cache: "no-store" }
      ),
      fetch(
        `https://api.deezer.com/search/artist?q=${encodeURIComponent(query)}&limit=${limit}`,
        { headers: { Accept: "application/json" }, cache: "no-store" }
      ),
    ]);

    const trackFailed = trackResponse.status === "rejected" || !trackResponse.value.ok;
    const artistFailed = artistResponse.status === "rejected" || !artistResponse.value.ok;
    const itunesTrackFailed = itunesTrackResponse.status === "rejected" || !itunesTrackResponse.value.ok;
    const itunesArtistFailed = itunesArtistResponse.status === "rejected" || !itunesArtistResponse.value.ok;
    const deezerTrackFailed = deezerTrackResponse.status === "rejected" || !deezerTrackResponse.value.ok;
    const deezerArtistFailed = deezerArtistResponse.status === "rejected" || !deezerArtistResponse.value.ok;
    if (trackFailed && artistFailed && itunesTrackFailed && itunesArtistFailed && deezerTrackFailed && deezerArtistFailed) {
      throw new Error("Music search failed");
    }

    const trackPayload = trackFailed ? { data: [] } : await trackResponse.value.json();
    const results = (trackPayload.data || [])
      .filter((track) => track.is_streamable)
      .map((track) => ({
        id: String(track.id),
        title: track.title,
        artist: track.user?.name || track.user?.handle || "Unknown artist",
        genre: track.genre || "Audius",
        duration: track.duration || 0,
        artwork: track.artwork?.["480x480"] || track.artwork?.["150x150"] || "",
        liked: false,
        source: "audius",
      }));
    let artists = [];
    if (!artistFailed) {
      const artistPayload = await artistResponse.value.json();
      artists = (artistPayload.data || [])
        .filter((artist) => artist.is_available !== false)
        .map((artist) => ({
          id: String(artist.id),
          name: artist.name || artist.handle,
          handle: artist.handle,
          followers: artist.follower_count || 0,
          artwork: artist.profile_picture?.["480x480"] || artist.profile_picture?.["150x150"] || "",
          source: "audius",
        }));
    }

    if (!itunesTrackFailed) {
      const itunesPayload = await itunesTrackResponse.value.json();
      const itunesResults = (itunesPayload.results || [])
        .filter((track) => track.previewUrl)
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
          fullQuery: `${track.trackName} ${track.artistName}`,
          fullQuery: `${track.trackName} ${track.artistName}`,
          preview: true,
        }));
      results.push(...itunesResults);
    }

    if (!itunesArtistFailed) {
      const itunesArtistPayload = await itunesArtistResponse.value.json();
      const itunesArtists = (itunesArtistPayload.results || [])
        .filter((artist) => artist.artistId && artist.artistName)
        .map((artist) => ({
          id: String(artist.artistId),
          name: artist.artistName,
          handle: artist.artistName,
          followers: 0,
          artwork: "",
          source: "itunes",
        }));
      artists.unshift(...itunesArtists);
    }

    if (!deezerTrackFailed) {
      const deezerPayload = await deezerTrackResponse.value.json();
      const deezerResults = (deezerPayload.data || [])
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
      results.push(...deezerResults);
    }

    if (!deezerArtistFailed) {
      const deezerArtistPayload = await deezerArtistResponse.value.json();
      const deezerArtists = (deezerArtistPayload.data || [])
        .filter((artist) => artist.id && artist.name)
        .map((artist) => ({
          id: String(artist.id),
          name: artist.name,
          handle: artist.name,
          followers: artist.nb_fan || 0,
          artwork: artist.picture_medium || "",
          source: "deezer",
        }));
      artists.unshift(...deezerArtists);
    }

    const uniqueResults = results.filter((track, index, all) =>
      all.findIndex((candidate) => candidate.title.toLowerCase() === track.title.toLowerCase()
        && candidate.artist.toLowerCase() === track.artist.toLowerCase()) === index
    );
    const uniqueArtists = artists.filter((artist, index, all) =>
      all.findIndex((candidate) => candidate.name.toLowerCase() === artist.name.toLowerCase()) === index
    );

    return Response.json({ results: uniqueResults, artists: uniqueArtists });
  } catch {
    return Response.json({ error: "Music search failed" }, { status: 502 });
  }
}
