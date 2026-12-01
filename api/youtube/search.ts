export interface YouTubeSearchVideo {
  id: string;
  title: string;
  url: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
}

function extractVideosFromYtInitialData(data: unknown): YouTubeSearchVideo[] {
  const found: YouTubeSearchVideo[] = [];
  const seen = new Set<string>();

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }

    const obj = node as Record<string, unknown>;
    const vr = (obj.videoRenderer || obj.compactVideoRenderer) as
      | Record<string, unknown>
      | undefined;

    if (vr && typeof vr.videoId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(vr.videoId)) {
      const videoId = vr.videoId;
      if (!seen.has(videoId)) {
        seen.add(videoId);
        const titleObj = vr.title as
          | { runs?: { text?: string }[]; simpleText?: string }
          | undefined;
        const title =
          titleObj?.runs?.map((r) => r.text || '').join('') || titleObj?.simpleText || '';

        const ownerObj = vr.ownerText as { runs?: { text?: string }[] } | undefined;
        const longByline = vr.longBylineText as { runs?: { text?: string }[] } | undefined;
        const channel =
          ownerObj?.runs?.[0]?.text || longByline?.runs?.[0]?.text || 'YouTube';

        const lengthObj = vr.lengthText as { simpleText?: string } | undefined;
        const viewsObj = vr.shortViewCountText as { simpleText?: string } | undefined;

        if (title) {
          found.push({
            id: videoId,
            title,
            url: `https://www.youtube.com/watch?v=${videoId}`,
            channel,
            duration: lengthObj?.simpleText || '',
            views: viewsObj?.simpleText || '',
            thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          });
        }
      }
    }

    for (const key of Object.keys(obj)) {
      walk(obj[key]);
    }
  };

  walk(data);
  return found.slice(0, 24);
}

function parseYtInitialDataFromHtml(html: string): unknown | null {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = '];
  for (const marker of markers) {
    const idx = html.indexOf(marker);
    if (idx === -1) continue;
    const start = idx + marker.length;
    const end = html.indexOf(';</script>', start);
    if (end === -1) continue;
    try {
      return JSON.parse(html.slice(start, end));
    } catch {
      // try next marker
    }
  }
  return null;
}

export async function searchYouTubeVideos(rawQuery: string): Promise<YouTubeSearchVideo[]> {
  const q = rawQuery.trim().slice(0, 120) || 'yangi gadjetlar tovarlar obzor';

  const urls = [
    `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAQ%3D%3D`,
    `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  ];

  for (const targetUrl of urls) {
    try {
      const res = await fetch(targetUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'uz,ru;q=0.9,en;q=0.8',
          Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+678',
        },
      });
      if (!res.ok) continue;
      const html = await res.text();
      const parsed = parseYtInitialDataFromHtml(html);
      if (!parsed) continue;
      const videos = extractVideosFromYtInitialData(parsed);
      if (videos.length > 0) return videos;
    } catch {
      // try fallback
    }
  }

  return [];
}

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const q = url.searchParams.get('q') || 'yangi gadjetlar tovarlar obzor';
    const videos = await searchYouTubeVideos(q);
    return Response.json({ ok: true, query: q, videos });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'Qidiruvda xatolik', videos: [] },
      { status: 500 }
    );
  }
}
