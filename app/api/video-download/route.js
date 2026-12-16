import { fetchCommonsFileInfo, safeCommonsFileTitle } from "../../../lib/commons-video";
import { attachmentDisposition } from "../../../lib/download-headers";

function safeFilename(value) {
  return value
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/[. ]+$/g, "")
    .slice(0, 180) || "sonora-video";
}

export async function GET(request) {
  const fileTitle = safeCommonsFileTitle(new URL(request.url).searchParams.get("file"));
  if (!fileTitle) {
    return Response.json({ error: "A valid Commons video is required" }, { status: 400 });
  }

  try {
    const file = await fetchCommonsFileInfo(fileTitle);
    if (!file) {
      return Response.json({ error: "This video is not openly licensed for download" }, { status: 403 });
    }

    const headers = {};
    const range = request.headers.get("range");
    if (range) headers.Range = range;
    const upstream = await fetch(file.mediaUrl, {
      headers,
      redirect: "follow",
      cache: "no-store",
    });
    if (!upstream.ok || !upstream.body) {
      throw new Error(`Commons media request failed (${upstream.status})`);
    }

    const filename = safeFilename(file.fileTitle.replace(/^File:/i, ""));
    const responseHeaders = new Headers({
      "Content-Type": file.mime,
      "Content-Disposition": attachmentDisposition(filename),
      "Cache-Control": "private, no-store",
      "Accept-Ranges": upstream.headers.get("accept-ranges") || "bytes",
    });
    for (const header of ["content-length", "content-range"]) {
      const value = upstream.headers.get(header);
      if (value) responseHeaders.set(header, value);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("Commons video download failed:", error);
    return Response.json({ error: "Video download unavailable" }, { status: 502 });
  }
}
