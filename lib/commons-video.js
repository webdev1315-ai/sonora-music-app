const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const USER_AGENT = "SonoraMusicApp/1.0 (https://github.com/webdev1315-ai/sonora-music-app)";

function metadataValue(metadata, key) {
  const value = metadata?.[key]?.value;
  return typeof value === "string" ? value : "";
}

export function isReusableCommonsLicense(license) {
  const normalized = String(license || "").trim().toLowerCase();
  return normalized === "cc0"
    || normalized === "cc0-1.0"
    || /^cc-by(?:-sa)?-(?:1\.0|2\.0|2\.5|3\.0|4\.0)$/.test(normalized)
    || /^pd(?:-|$)/.test(normalized);
}

export function safeCommonsFileTitle(value) {
  if (typeof value !== "string" || value.length > 255 || /[\u0000-\u001f]/.test(value)) {
    return null;
  }
  const title = value.trim().replace(/ /g, "_");
  return /^File:[^/\\?#]+$/i.test(title) ? title : null;
}

function mapCommonsPage(page) {
  const info = page?.imageinfo?.[0];
  if (!info) return null;

  const license = metadataValue(info.extmetadata, "License");
  const isVideo = info.mime?.startsWith("video/")
    || (info.mime === "application/ogg" && Number(info.width) > 0 && Number(info.height) > 0);
  if (!isVideo || !isReusableCommonsLicense(license)) return null;
  const mediaUrl = new URL(info.url);
  if (mediaUrl.hostname !== "upload.wikimedia.org" || mediaUrl.protocol !== "https:") return null;

  const title = page.title.replace(/^File:/i, "");
  const artist = metadataValue(info.extmetadata, "Artist")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
  const licenseName = metadataValue(info.extmetadata, "LicenseShortName");
  const attribution = metadataValue(info.extmetadata, "Attribution")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();

  return {
    id: String(page.pageid),
    fileTitle: page.title,
    title: title.replace(/\.[^.]+$/, "").replace(/_/g, " "),
    artist: artist || "Wikimedia Commons",
    duration: Number(info.duration) || 0,
    thumbnail: info.thumburl || "",
    mediaUrl: info.url,
    mime: info.mime === "application/ogg" ? "video/ogg" : info.mime,
    size: Number(info.size) || 0,
    license: licenseName || license,
    licenseUrl: metadataValue(info.extmetadata, "LicenseUrl"),
    attribution,
    sourceUrl: info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`,
  };
}

export async function fetchCommonsFileInfos(fileTitles) {
  if (!fileTitles.length) return [];
  const params = new URLSearchParams({
    action: "query",
    titles: fileTitles.join("|"),
    prop: "imageinfo",
    iiprop: "url|mime|size|extmetadata",
    iiurlwidth: "640",
    format: "json",
  });
  const response = await fetch(`${COMMONS_API}?${params}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Commons metadata request failed (${response.status})`);
  const payload = await response.json();
  if (payload.error) throw new Error(`Commons metadata error: ${payload.error.code}`);
  const pages = Object.values(payload.query?.pages || {});
  const pageByTitle = new Map(pages.map((page) => [page.title.replace(/_/g, " "), page]));
  return fileTitles
    .map((title) => pageByTitle.get(title.replace(/_/g, " ")))
    .map(mapCommonsPage)
    .filter(Boolean);
}

export async function fetchCommonsFileInfo(fileTitle) {
  const [file] = await fetchCommonsFileInfos([fileTitle]);
  return file || null;
}
