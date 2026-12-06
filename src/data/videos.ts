// Vidéos du groupe (videos.json), liées ou non à un concert (events.json).
// Une vidéo peut exister sans concert (répète, clip…) et un concert peut avoir
// zéro, une ou plusieurs vidéos (playlist complète, extraits…).
import videosConfig from "./videos.json";
import { events, upcomingEvents, type SiteEvent } from "./events";

export type VideoKind = "playlist" | "extrait" | "repete" | "clip" | "coulisses";

/** Libellés affichés pour chaque catégorie de vidéo. */
export const VIDEO_KINDS: Record<VideoKind, { badge: string; label: string }> = {
  playlist: { badge: "Concert", label: "Playlist du concert" },
  extrait: { badge: "Extrait", label: "Extrait live" },
  repete: { badge: "Répète", label: "Session en répète" },
  clip: { badge: "Clip", label: "Clip" },
  coulisses: { badge: "Coulisses", label: "Coulisses" }
};

interface VideoConfig {
  title?: string;
  url?: string;
  kind?: string;
  date?: string;
  concert?: string;
  description?: string;
}

export interface SiteVideo {
  id: string;
  title: string;
  url: string;
  kind: VideoKind;
  kindBadge: string;
  kindLabel: string;
  platform: string;
  date: string;
  description: string;
  thumbnail?: string;
  concert?: SiteEvent;
}

const PLATFORMS: { match: RegExp; name: string }[] = [
  { match: /(^|\.)(youtube\.com|youtu\.be)$/, name: "YouTube" },
  { match: /(^|\.)instagram\.com$/, name: "Instagram" },
  { match: /(^|\.)facebook\.com$/, name: "Facebook" },
  { match: /(^|\.)tiktok\.com$/, name: "TikTok" }
];

/** Miniature YouTube quand le lien vise une vidéo précise (pas une playlist). */
function youtubeThumbnail(url: URL): string | undefined {
  const host = url.hostname.replace(/^www\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = url.pathname.slice(1);
  else if (/youtube\.com$/.test(host)) id = url.pathname.startsWith("/shorts/") ? url.pathname.split("/")[2] : url.searchParams.get("v");
  return id && /^[\w-]{6,}$/.test(id) ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : undefined;
}

/** Ancre de la carte d'un concert (page des anciens concerts). */
export const concertAnchor = (event: SiteEvent) => `concert-${event.date}`;

/** Lien vers la carte d'un concert : accueil s'il est à venir, sinon page des anciens concerts. */
export function concertHref(event: SiteEvent) {
  return upcomingEvents.includes(event) ? "/" : `/anciens-evenements/#${concertAnchor(event)}`;
}

/** Lien vers la carte d'une vidéo (page des vidéos). */
export const videoHref = (video: SiteVideo) => `/concerts-videos/#${video.id}`;

const usedIds = new Set<string>();

export const videos: SiteVideo[] = (videosConfig as VideoConfig[])
  .map((item, index) => {
    if (!item.title || !item.url || !item.kind || !item.date) {
      throw new Error(`videos.json : vidéo #${index} incomplète ("title", "url", "kind" et "date" sont requis).`);
    }
    if (!(item.kind in VIDEO_KINDS)) {
      throw new Error(`videos.json : vidéo #${index}, "kind" inconnu "${item.kind}" (attendu : ${Object.keys(VIDEO_KINDS).join(", ")}).`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date)) {
      throw new Error(`videos.json : vidéo #${index}, date "${item.date}" invalide (format AAAA-MM-JJ).`);
    }

    let url: URL;
    try {
      url = new URL(item.url);
    } catch {
      throw new Error(`videos.json : vidéo #${index}, lien invalide "${item.url}".`);
    }

    let concert: SiteEvent | undefined;
    if (item.concert) {
      concert = events.find((event) => event.date === item.concert);
      if (!concert) {
        throw new Error(`videos.json : vidéo #${index}, aucun concert le ${item.concert} dans events.json.`);
      }
    }

    let id = `video-${item.date}`;
    for (let n = 2; usedIds.has(id); n++) id = `video-${item.date}-${n}`;
    usedIds.add(id);

    const host = url.hostname.replace(/^www\./, "");
    const kind = item.kind as VideoKind;
    return {
      id,
      title: item.title,
      url: item.url,
      kind,
      kindBadge: VIDEO_KINDS[kind].badge,
      kindLabel: VIDEO_KINDS[kind].label,
      platform: PLATFORMS.find((p) => p.match.test(host))?.name ?? host,
      date: item.date,
      description: item.description || item.title,
      thumbnail: youtubeThumbnail(url),
      concert
    };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

/** Vidéos d'un concert, de la plus récente à la plus ancienne. */
export const videosOfConcert = (event: SiteEvent) => videos.filter((video) => video.concert === event);

export const featuredVideos = videos.slice(0, 3);
export const hasMoreVideos = videos.length > featuredVideos.length;
