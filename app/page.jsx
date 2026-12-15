"use client";

import { useEffect, useRef, useState } from "react";

const navItems = [
  { id: "home", label: "Home", icon: "home" },
  { id: "videos", label: "Video Music", icon: "smart_display" },
  { id: "library", label: "My Library", icon: "library_music" },
];

function Icon({ name }) {
  return <span className="material-symbols-rounded" aria-hidden="true">{name}</span>;
}

function SplashScreen() {
  return (
    <div className="splash-screen" aria-label="Sonora">
      <div className="splash-logo">
        <span className="splash-ring" />
        <span className="splash-orbit splash-orbit-one" />
        <span className="splash-orbit splash-orbit-two" />
        <span className="splash-particle splash-particle-one" />
        <span className="splash-particle splash-particle-two" />
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <path d="M72 29c-8-8-18-12-29-12-14 0-24 7-24 18 0 13 12 17 28 21 13 3 20 7 20 16 0 11-10 18-25 18-12 0-23-5-31-13" />
        </svg>
      </div>
      <span className="splash-wordmark">SONORA</span>
      <span className="splash-line" />
    </div>
  );
}

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function SearchResult({ track, index, active, playing, onPlay, onDownload, onFavorite }) {
  return (
    <article className={`track-row search-result ${active ? "active" : ""}`} onClick={() => onPlay(track)}>
      <span className="track-index">{active && playing ? "♪" : String(index + 1).padStart(2, "0")}</span>
      {track.artwork ? <img className="track-cover" src={track.artwork} alt="" /> : <span className="track-cover placeholder-cover" />}
      <span className="track-meta"><strong>{track.title}</strong><span>{track.artist}</span></span>
      <span className="track-album">{track.genre || "Audius"}</span>
      <span className="track-duration">{formatDuration(track.duration)}</span>
      <button className={`track-heart ${track.liked ? "liked" : ""}`} aria-label="Favorite" onClick={(event) => { event.stopPropagation(); onFavorite(track.id); }}><Icon name="favorite" /></button>
      <button className="download-button" aria-label={`Download ${track.title}`} onClick={(event) => { event.stopPropagation(); onDownload(track); }}><Icon name="download" /></button>
    </article>
  );
}

function ArtistCard({ artist, onOpen }) {
  return (
    <button className="artist-card" onClick={() => onOpen(artist)}>
      {artist.artwork ? <img src={artist.artwork} alt="" /> : <span className="artist-placeholder"><Icon name="person" /></span>}
      <span><strong>{artist.name}</strong><small>@{artist.handle} · {artist.followers.toLocaleString()} followers</small></span>
      <b>View tracks →</b>
    </button>
  );
}

function VideoCard({ video, onPlay, onDownload }) {
  return (
    <article className="video-card" onClick={() => onPlay(video)}>
      <div className="video-thumbnail">
        <img src={video.thumbnail} alt="" />
        <span className="video-duration">{formatDuration(video.duration)}</span>
        <span className="video-play"><Icon name="play_arrow" /></span>
      </div>
      <div className="video-card-copy"><strong>{video.title}</strong><span>{video.artist}</span></div>
      <button className="download-button" aria-label={`Download ${video.title}`} onClick={(event) => { event.stopPropagation(); onDownload(video); }}><Icon name="download" /></button>
    </article>
  );
}

export default function Home() {
  const [splashVisible, setSplashVisible] = useState(true);
  const [view, setView] = useState("home");
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [videoQuery, setVideoQuery] = useState("");
  const [submittedVideoQuery, setSubmittedVideoQuery] = useState("");
  const [results, setResults] = useState([]);
  const [artists, setArtists] = useState([]);
  const [videoResults, setVideoResults] = useState([]);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState("");
  const [currentVideo, setCurrentVideo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [currentTrack, setCurrentTrack] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(72);
  const [toast, setToast] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [downloadTarget, setDownloadTarget] = useState(null);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [themeMode, setThemeMode] = useState("system");
  const audioRef = useRef(null);
  const toastTimer = useRef(null);
  const skipNextSearch = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setSplashVisible(false), 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("sonora-theme");
    if (["dark", "light", "system"].includes(savedTheme)) setThemeMode(savedTheme);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    localStorage.setItem("sonora-theme", themeMode);
  }, [themeMode]);

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.querySelector("#searchInput")?.focus();
      }
    };
    document.addEventListener("keydown", handleShortcut);
    return () => document.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    const term = submittedQuery.trim();
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      setLoading(false);
      return;
    }
    if (!term) {
      setResults([]);
      setLoading(false);
      setError("");
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/search?q=${encodeURIComponent(term)}&limit=25`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Search unavailable");
        return response.json();
      })
      .then((data) => {
        setResults(data.results || []);
        setArtists(data.artists || []);
        const fullTrack = (data.results || []).find((track) => track.fullQuery);
        if (fullTrack) {
          fetch(`/api/full-stream?q=${encodeURIComponent(fullTrack.fullQuery)}&v=2`)
            .then((response) => {
              if (!response.ok) throw new Error("Full-track prefetch unavailable");
              return response.blob();
            })
            .catch((reason) => console.warn("Full-track prefetch:", reason.message));
        }
      })
      .catch((reason) => {
        if (reason.name !== "AbortError") setError("We couldn’t reach the music service. Please try again.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [submittedQuery]);

  useEffect(() => {
    const term = submittedVideoQuery.trim();
    if (!term) {
      setVideoResults([]);
      setVideoLoading(false);
      setVideoError("");
      return;
    }
    const controller = new AbortController();
    setVideoLoading(true);
    setVideoError("");
    fetch(`/api/video-search?q=${encodeURIComponent(term)}&limit=25`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Video search unavailable");
        return response.json();
      })
      .then((data) => setVideoResults(data.results || []))
      .catch((reason) => {
        if (reason.name !== "AbortError") setVideoError("We couldn’t reach the video service. Please try again.");
      })
      .finally(() => setVideoLoading(false));
    return () => controller.abort();
  }, [submittedVideoQuery]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    audio.volume = volume / 100;
  }, [volume, currentTrack]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (playing) {
      audio.load();
      audio.play().catch(() => {
        setPlaying(false);
        showToast("Playback unavailable. Try another track.");
      });
    }
    else audio.pause();
  }, [playing, currentTrack?.id]);

  function showToast(message) {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }

  function submitSearch(event) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("musicSearch");
    const term = input?.value.trim();
    if (!term) return;
    const mode = event.currentTarget.dataset.mode;
    if (mode === "videos") {
      setSubmittedVideoQuery(term);
      setVideoQuery(term);
    } else {
      setSubmittedQuery(term);
      setView("home");
    }
  }

  function playTrack(track) {
    setCurrentTrack(track);
    setProgress(0);
    setPlaying(true);
    showToast(`Playing ${track.title}`);
  }

  function moveTrack(direction) {
    if (!currentTrack || results.length === 0) return;
    const currentIndex = results.findIndex((track) => track.id === currentTrack.id);
    const safeIndex = currentIndex < 0 ? 0 : currentIndex;
    const nextIndex = (safeIndex + direction + results.length) % results.length;
    playTrack(results[nextIndex]);
  }

  function shuffleTrack() {
    if (results.length < 2) return;
    const choices = results.filter((track) => track.id !== currentTrack?.id);
    playTrack(choices[Math.floor(Math.random() * choices.length)]);
  }

  function seekTrack(value) {
    setProgress(value);
    const audio = audioRef.current;
    if (!audio) return;
    const duration = Number.isFinite(audio.duration) ? audio.duration : Math.min(currentTrack.duration, 29);
    const target = duration * value / 100;
    if (Number.isFinite(target)) audio.currentTime = target;
  }

  function openDownloadMenu(track) {
    setDownloadTarget(track);
    setDownloadMenuOpen(true);
  }

  async function openArtist(artist) {
    setLoading(true);
    setError("");
    setSubmittedQuery(artist.name);
    skipNextSearch.current = true;
    setQuery(artist.name);
    setArtists([]);
    try {
      const response = await fetch(`/api/artist-tracks?id=${encodeURIComponent(artist.id)}&source=${encodeURIComponent(artist.source || "audius")}`);
      if (!response.ok) throw new Error("Artist tracks unavailable");
      const data = await response.json();
      setResults(data.results || []);
      if (!data.results?.length) showToast(`${artist.name} has no streamable tracks`);
    } catch {
      setError("We couldn’t load this artist’s tracks.");
    } finally {
      setLoading(false);
    }
  }

  function toggleFavorite(id) {
    setResults((items) => items.map((track) => track.id === id ? { ...track, liked: !track.liked } : track));
  }

  async function downloadTrack(track) {
    showToast(`Preparing ${track.title}…`);
    const params = new URLSearchParams({
      id: track.id,
      name: track.title,
      source: track.source || "audius",
    });
    if (track.streamUrl) params.set("url", track.streamUrl);
    const anchor = document.createElement("a");
    anchor.href = `/api/download?${params}`;
    anchor.download = `${track.title} - ${track.artist}.mp3`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    showToast("Download started");
  }

  async function downloadVideoForTrack(track) {
    showToast(`Finding video for ${track.title}…`);
    try {
      const searchResponse = await fetch(`/api/video-search?q=${encodeURIComponent(`${track.title} ${track.artist}`)}&limit=1`);
      if (!searchResponse.ok) throw new Error("Video search unavailable");
      const searchData = await searchResponse.json();
      const video = searchData.results?.[0];
      if (!video) throw new Error("Video unavailable");
      await downloadVideo(video);
    } catch {
      showToast("This video cannot be downloaded");
    }
  }

  async function downloadVideo(video) {
    showToast(`Preparing ${video.title}…`);
    const params = new URLSearchParams({ id: video.id, name: video.title });
    const anchor = document.createElement("a");
    anchor.href = `/api/video-download?${params}`;
    anchor.download = `${video.title}.mp4`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    showToast("Video download started");
  }

  const favorites = results.filter((track) => track.liked);
  const visibleResults = view === "library" ? favorites : results;

  return (
    <div className="app-shell">
      {splashVisible && <SplashScreen />}
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark"><span /><span /><span /></span><span>sonora</span></div>
        <nav className="nav-list">
          {navItems.map((item) => <button key={item.id} className={`nav-item ${view === item.id ? "active" : ""}`} onClick={() => setView(item.id)}><Icon name={item.icon} /><span>{item.label}</span></button>)}
        </nav>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark"><span /><span /><span /></span><span>sonora</span></div>
          <form className={`search-box ${searchOpen ? "expanded" : ""}`} data-mode={view} onSubmit={submitSearch} onClick={() => setSearchOpen(true)}>
            <Icon name="search" />
            <input id="searchInput" name="musicSearch" type="search" placeholder={view === "videos" ? "Song or artist" : "Song, artist, album"} value={view === "videos" ? videoQuery : query} onChange={(event) => view === "videos" ? setVideoQuery(event.target.value) : setQuery(event.target.value)} onBlur={() => !(view === "videos" ? videoQuery : query) && setSearchOpen(false)} />
            {query && view !== "videos" && <button type="button" className="search-clear" aria-label="Clear" onClick={() => setQuery("")}><Icon name="close" /></button>}
            {videoQuery && view === "videos" && <button type="button" className="search-clear" aria-label="Clear" onClick={() => setVideoQuery("")}><Icon name="close" /></button>}
            <button type="submit" className="search-submit" aria-label="Search"><Icon name="search" /></button>
          </form>
          <div className="theme-control" aria-label="Theme">
            <button className={themeMode === "light" ? "active" : ""} onClick={() => setThemeMode("light")} aria-label="Light theme"><Icon name="light_mode" /></button>
            <button className={themeMode === "dark" ? "active" : ""} onClick={() => setThemeMode("dark")} aria-label="Dark theme"><Icon name="dark_mode" /></button>
            <button className={themeMode === "system" ? "active" : ""} onClick={() => setThemeMode("system")} aria-label="System theme"><Icon name="settings_brightness" /></button>
          </div>
        </header>

        {view === "home" && <section className="view active">
          <div className="hero"><div><p className="eyebrow">Sonora</p><h1>Your music.</h1><p className="hero-copy">Search. Play. Save.</p></div><div className="hero-art" aria-hidden="true"><span className="orb orb-one" /><span className="orb orb-two" /><div className="vinyl"><div className="vinyl-label"><span /></div></div></div></div>
          <section className="content-section">
            <div className="section-heading"><div><p className="eyebrow">{submittedQuery ? submittedQuery : "Discover"}</p><h2>{submittedQuery ? "Results" : "Explore"}</h2></div>{results.length > 0 && <span className="result-count">{results.length} tracks</span>}</div>
            {!submittedQuery && <div className="empty-state"><span className="empty-icon"><Icon name="search" /></span><h3>Find your sound</h3><p>Song, artist, or album.</p></div>}
            {loading && <div className="loading-state"><span /><span /><span /></div>}
            {!loading && error && <div className="empty-state error-state"><h3>Something went wrong</h3><p>{error}</p></div>}
            {!loading && submittedQuery && results.length === 0 && artists.length === 0 && !error && <div className="empty-state"><h3>No results</h3><p>Try another search.</p></div>}
            {!loading && artists.length > 0 && <div className="artist-grid">{artists.map((artist) => <ArtistCard key={artist.id} artist={artist} onOpen={openArtist} />)}</div>}
            {!loading && visibleResults.length > 0 && <div className="track-list">{visibleResults.map((track, index) => <SearchResult key={track.id} track={track} index={index} active={currentTrack?.id === track.id} playing={playing} onPlay={playTrack} onDownload={openDownloadMenu} onFavorite={toggleFavorite} />)}</div>}
          </section>
        </section>}

        {view === "library" && <section className="view active"><div className="page-heading"><p className="eyebrow">Library</p><h1>Favorites</h1></div><section className="content-section"><div className="section-heading"><h2>Saved</h2><span className="result-count">{favorites.length} tracks</span></div>{favorites.length === 0 ? <div className="empty-state"><span className="empty-icon"><Icon name="favorite" /></span><h3>Nothing saved</h3><p>Tap a heart to add music.</p></div> : <div className="track-list">{favorites.map((track, index) => <SearchResult key={track.id} track={track} index={index} active={currentTrack?.id === track.id} playing={playing} onPlay={playTrack} onDownload={openDownloadMenu} onFavorite={toggleFavorite} />)}</div>}</section></section>}

        {view === "videos" && <section className="view active">
          <div className="page-heading"><p className="eyebrow">Video</p><h1>Music in motion</h1></div>
          {currentVideo && <div className="video-player"><iframe src={`https://www.youtube-nocookie.com/embed/${currentVideo.id}?autoplay=1&rel=0&modestbranding=1`} title={currentVideo.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /><div className="video-player-copy"><div><h2>{currentVideo.title}</h2><p>{currentVideo.artist}</p></div><button className="download-panel-button" onClick={() => downloadVideo(currentVideo)}><Icon name="download" /> Video</button></div></div>}
          <section className="content-section">
            <div className="section-heading"><div><p className="eyebrow">{submittedVideoQuery ? submittedVideoQuery : "Video"}</p><h2>{submittedVideoQuery ? "Results" : "Explore"}</h2></div>{videoResults.length > 0 && <span className="result-count">{videoResults.length} videos</span>}</div>
            {!submittedVideoQuery && <div className="empty-state"><span className="empty-icon"><Icon name="play_arrow" /></span><h3>Find a video</h3><p>Song or artist.</p></div>}
            {videoLoading && <div className="loading-state"><span /><span /><span /></div>}
            {!videoLoading && videoError && <div className="empty-state error-state"><h3>Something went wrong</h3><p>{videoError}</p></div>}
            {!videoLoading && submittedVideoQuery && videoResults.length === 0 && !videoError && <div className="empty-state"><h3>No results</h3><p>Try another search.</p></div>}
            {!videoLoading && videoResults.length > 0 && <div className="video-grid">{videoResults.map((video) => <VideoCard key={video.id} video={video} onPlay={setCurrentVideo} onDownload={downloadVideo} />)}</div>}
          </section>
        </section>}
      </main>

      {currentTrack && <aside className="now-playing-panel">
        <div className="panel-heading"><div><p className="eyebrow">Now playing</p><h2>On repeat</h2></div></div>
        {currentTrack.artwork ? <img className="album-art large" src={currentTrack.artwork} alt="" /> : <div className="album-art large placeholder-cover" />}
        <div className="now-track"><div><h3>{currentTrack.title}</h3><p>{currentTrack.artist}</p></div><button className={`heart-button ${currentTrack.liked ? "liked" : ""}`} onClick={() => toggleFavorite(currentTrack.id)}><Icon name="favorite" /></button></div>
        <div className="progress-block"><input className="range-slider" type="range" min="0" max="100" value={progress} style={{ "--range": `${progress}%` }} onChange={(event) => seekTrack(Number(event.target.value))} /><div className="time-row"><span>{formatDuration(currentTrack.duration * progress / 100)}</span><span>{formatDuration(currentTrack.duration)}</span></div></div>
        <div className="player-controls">
          <button className={`icon-button ${shuffleEnabled ? "active" : ""}`} onClick={() => { setShuffleEnabled(!shuffleEnabled); if (!shuffleEnabled) shuffleTrack(); }} aria-label="Shuffle"><Icon name="shuffle" /></button>
          <button className="icon-button" onClick={() => moveTrack(-1)} aria-label="Previous"><Icon name="skip_previous" /></button>
          <button className="play-button" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}><Icon name={playing ? "pause" : "play_arrow"} /></button>
          <button className="icon-button" onClick={() => moveTrack(1)} aria-label="Next"><Icon name="skip_next" /></button>
        </div>
        <div className="volume-control"><Icon name="volume_up" /><input className="range-slider" type="range" min="0" max="100" value={volume} style={{ "--range": `${volume}%` }} onChange={(event) => setVolume(Number(event.target.value))} /></div>
        <button className="download-panel-button" onClick={() => openDownloadMenu(currentTrack)}><Icon name="download" /> Download</button>
      </aside>}

      {currentTrack && <div className="mobile-player"><img className="mobile-cover" src={currentTrack.artwork} alt="" /><div className="mobile-track"><strong>{currentTrack.title}</strong><span>{currentTrack.artist}</span></div><button className="mobile-play" onClick={() => setPlaying(!playing)}><Icon name={playing ? "pause" : "play_arrow"} /></button></div>}
      <nav className="mobile-nav">{navItems.map((item) => <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => setView(item.id)}><Icon name={item.icon} /><span>{item.label}</span></button>)}</nav>
      <div className={`toast ${toast ? "show" : ""}`} role="status">{toast}</div>
      {downloadMenuOpen && downloadTarget && <div className="download-menu" role="dialog" aria-label="Download options">
        <div className="download-menu-heading"><span>Download</span><button aria-label="Close" onClick={() => setDownloadMenuOpen(false)}><Icon name="close" /></button></div>
        <button onClick={() => { downloadTrack(downloadTarget); setDownloadMenuOpen(false); }}><span className="download-choice-icon"><Icon name="music_note" /></span><span><strong>Music</strong><small>Audio file</small></span><Icon name="arrow_forward" /></button>
        <button onClick={() => { downloadVideoForTrack(downloadTarget); setDownloadMenuOpen(false); }}><span className="download-choice-icon"><Icon name="movie" /></span><span><strong>Video</strong><small>Music video</small></span><Icon name="arrow_forward" /></button>
      </div>}
      {currentTrack && <audio ref={audioRef} src={currentTrack.source === "deezer" ? `/api/stream?${new URLSearchParams({ id: currentTrack.id, source: "deezer", v: "2", url: currentTrack.streamUrl })}` : currentTrack.fullQuery ? `/api/full-stream?${new URLSearchParams({ q: currentTrack.fullQuery, v: "2", ...(currentTrack.streamUrl ? { url: currentTrack.streamUrl } : {}) })}` : `/api/stream?${new URLSearchParams({ id: currentTrack.id, source: currentTrack.source || "audius", v: "2", ...(currentTrack.streamUrl ? { url: currentTrack.streamUrl } : {}) })}`} onTimeUpdate={(event) => setProgress(Math.min(100, event.currentTarget.currentTime / currentTrack.duration * 100))} onEnded={() => moveTrack(1)} />}
    </div>
  );
}
