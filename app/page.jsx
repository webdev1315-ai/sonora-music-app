"use client";

import { useEffect, useState } from "react";

function Icon({ name }) {
  return <span className="material-symbols-rounded" aria-hidden="true">{name}</span>;
}

function videoDownloadUrl(video) {
  return `/api/video-download?${new URLSearchParams({ file: video.fileTitle })}`;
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

function VideoCard({ video, onPlay }) {
  return (
    <article className="video-card">
      <button type="button" className="video-card-preview" onClick={() => onPlay(video)} aria-label={`Play ${video.title}`}>
        <div className="video-thumbnail">
          {video.thumbnail ? <img src={video.thumbnail} alt="" /> : <span className="placeholder-cover" />}
          {video.duration > 0 && <span className="video-duration">{formatDuration(video.duration)}</span>}
          <span className="video-play"><Icon name="play_arrow" /></span>
        </div>
      </button>
      <div className="video-card-copy">
        <strong>{video.title}</strong>
        <span>{video.artist}</span>
        <a href={video.sourceUrl} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>{video.license} · Source</a>
      </div>
      <a className="download-button" href={videoDownloadUrl(video)} download aria-label={`Download ${video.title}`} title="Download licensed video" onClick={(event) => event.stopPropagation()}><Icon name="download" /></a>
    </article>
  );
}

export default function Home() {
  const [splashVisible, setSplashVisible] = useState(true);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [searchRevision, setSearchRevision] = useState(0);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [videoResults, setVideoResults] = useState([]);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState("");
  const [currentVideo, setCurrentVideo] = useState(null);
  const [playbackError, setPlaybackError] = useState("");
  const [themeMode, setThemeMode] = useState("system");

  useEffect(() => {
    const timer = setTimeout(() => setSplashVisible(false), 1800);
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
    const term = submittedQuery.trim();
    if (!term) {
      setVideoResults([]);
      setVideoLoading(false);
      setVideoError("");
      return;
    }

    const controller = new AbortController();
    setVideoLoading(true);
    setVideoResults([]);
    setVideoError("");
    fetch(`/api/video-search?q=${encodeURIComponent(term)}&limit=25`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Video search unavailable");
        return response.json();
      })
      .then((data) => setVideoResults(data.results || []))
      .catch((reason) => {
        if (reason.name !== "AbortError") {
          setVideoResults([]);
          setVideoError("We couldn’t reach video search. Please try again.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setVideoLoading(false);
      });
    return () => controller.abort();
  }, [submittedQuery, searchRevision]);

  useEffect(() => {
    const term = query.trim();
    if (!searchOpen || term.length < 2) {
      setSuggestions([]);
      setSuggestionsLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSuggestionsLoading(true);
      try {
        const response = await fetch(`/api/video-search?q=${encodeURIComponent(term)}&limit=5`, { signal: controller.signal });
        if (!response.ok) throw new Error("Video suggestions unavailable");
        const data = await response.json();
        setSuggestions(data.results || []);
      } catch (reason) {
        if (reason.name !== "AbortError") {
          setSuggestions([]);
          console.warn("Video search suggestions failed:", reason.message);
        }
      } finally {
        if (!controller.signal.aborted) setSuggestionsLoading(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchOpen]);

  function submitSearch(event) {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    setSearchOpen(false);
    setSuggestions([]);
    setSubmittedQuery(term);
    setSearchRevision((revision) => revision + 1);
  }

  function selectSuggestion(video) {
    const term = `${video.title} ${video.artist}`.trim();
    setQuery(term);
    setSubmittedQuery(term);
    setSearchRevision((revision) => revision + 1);
    setSearchOpen(false);
    setSuggestions([]);
  }

  function selectVideo(video) {
    setCurrentVideo(video);
    setPlaybackError("");
  }

  return (
    <div className="app-shell video-only-shell">
      {splashVisible && <SplashScreen />}
      <main className="main-content video-only-content">
        <header className="topbar">
          <a className="site-brand" href="/" aria-label="Sonora Video home">
            <span className="brand-mark"><span /><span /><span /></span>
            <span>sonora<span className="site-brand-subtitle"> / video</span></span>
          </a>
          <div className="search-container">
            <form className="search-box" onSubmit={submitSearch}>
              <Icon name="search" />
              <input
                id="searchInput"
                name="videoSearch"
                type="search"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={searchOpen && suggestions.length > 0}
                aria-controls="searchSuggestions"
                placeholder="Search the video library"
                enterKeyHint="search"
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(event) => setQuery(event.target.value)}
                onBlur={() => setSearchOpen(false)}
              />
              {query && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQuery("")}><Icon name="close" /></button>}
              <button type="submit" className="search-submit" aria-label="Search videos"><Icon name="search" /></button>
            </form>
            {searchOpen && (suggestionsLoading || suggestions.length > 0) && <div className="search-suggestions" id="searchSuggestions" role="listbox" aria-label="Video suggestions">
              {suggestionsLoading && <div className="suggestions-loading">Searching videos…</div>}
              {suggestions.map((video) => (
                <button
                  type="button"
                  role="option"
                  aria-selected="false"
                  className="search-suggestion"
                  key={video.id}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => selectSuggestion(video)}
                >
                  <span className="suggestion-icon"><Icon name="movie" /></span>
                  <span className="suggestion-copy"><strong>{video.title}</strong><small>{video.artist}</small></span>
                  <span className="suggestion-kind">{video.license}</span>
                </button>
              ))}
            </div>}
          </div>
          <div className="theme-control" aria-label="Theme">
            <button className={themeMode === "light" ? "active" : ""} onClick={() => setThemeMode("light")} aria-label="Light theme"><Icon name="light_mode" /></button>
            <button className={themeMode === "dark" ? "active" : ""} onClick={() => setThemeMode("dark")} aria-label="Dark theme"><Icon name="dark_mode" /></button>
            <button className={themeMode === "system" ? "active" : ""} onClick={() => setThemeMode("system")} aria-label="System theme"><Icon name="settings_brightness" /></button>
          </div>
        </header>

        <section className="view active">
          <div className="page-heading">
            <div className="page-heading-copy">
              <p className="eyebrow"><Icon name="public" /> Open video library</p>
              <h1>Stories,<br />in motion.</h1>
              <p className="hero-copy">Discover memorable footage from around the world. Every video is openly licensed and ready to explore.</p>
              <div className="hero-badges">
                <span><Icon name="verified" /> Openly licensed</span>
                <span><Icon name="download" /> Free to download</span>
              </div>
            </div>
            <div className="page-heading-art" aria-hidden="true">
              <span className="hero-art-orbit hero-art-orbit-outer" />
              <span className="hero-art-orbit hero-art-orbit-inner" />
              <span className="hero-art-disc"><Icon name="play_arrow" /></span>
              <span className="hero-art-caption">FRAME<br />YOUR WORLD</span>
            </div>
          </div>
          {currentVideo && <div className="video-player">
            <video
              key={currentVideo.id}
              src={currentVideo.mediaUrl}
              poster={currentVideo.thumbnail}
              controls
              playsInline
              onError={() => setPlaybackError("This video could not be played here. You can download it or choose another video.")}
            />
            <div className="video-player-copy">
              <div>
                <h2>{currentVideo.title}</h2>
                <p>{currentVideo.artist}</p>
                {playbackError && <p className="video-playback-error" role="status">{playbackError}</p>}
                <a href={currentVideo.sourceUrl} target="_blank" rel="noreferrer">{currentVideo.license} · View source</a>
                {currentVideo.attribution && <p className="video-attribution">{currentVideo.attribution}</p>}
              </div>
              <a className="download-panel-button" href={videoDownloadUrl(currentVideo)} download><Icon name="download" /> Download video</a>
            </div>
          </div>}
          <section className="content-section">
            <div className="section-heading">
              <div><p className="eyebrow">{submittedQuery || "The collection"}</p><h2>{submittedQuery ? "Search results" : "Explore the archive"}</h2></div>
              {videoResults.length > 0 && <span className="result-count"><Icon name="movie" /> {videoResults.length} videos</span>}
            </div>
            {!submittedQuery && <div className="empty-state"><span className="empty-icon"><Icon name="movie" /></span><h3>Your next favorite frame is out there.</h3><p>Search by subject, song, or artist to discover videos from the Commons collection.</p></div>}
            {videoLoading && <div className="loading-state"><span /><span /><span /></div>}
            {!videoLoading && videoError && <div className="empty-state error-state"><h3>Video search failed</h3><p>{videoError}</p></div>}
            {!videoLoading && submittedQuery && videoResults.length === 0 && !videoError && <div className="empty-state"><h3>No videos found</h3><p>Try a different search.</p></div>}
            {!videoLoading && videoResults.length > 0 && <div className="video-grid">{videoResults.map((video) => <VideoCard key={video.id} video={video} onPlay={selectVideo} />)}</div>}
          </section>
        </section>
      </main>
    </div>
  );
}
