// Vidéos du groupe (videos.json), liées ou non à un concert (events.json).
// Une vidéo peut exister sans concert (répète, clip…) et un concert peut avoir
// zéro, une ou plusieurs vidéos (playlist complète, extraits…).
// Les vidéos d'un même concert sont regroupées en une seule carte ("pile").
import videosConfig from "./videos.json";
import { events, upcomingEvents, type SiteEvent } from "./events";

export type VideoKind = "playlist" | "extrait" | "repete" | "clip" | "coulisses";

/** Libellés affichés pour chaque catégorie de vidéo. */
export const VIDEO_KINDS: Record<VideoKind, { badge: string; badgePlural: string; label: string }> = {
  playlist: { badge: "Concert", badgePlural: "Concert", label: "Playlist du concert" },
  extrait: { badge: "Extrait", badgePlural: "Extraits", label: "Extrait live" },
  repete: { badge: "Répète", badgePlural: "Répètes", label: "Session en répète" },
  clip: { badge: "Clip", badgePlural: "Clips", label: "Clip" },
  coulisses: { badge: "Coulisses", badgePlural: "Coulisses", label: "Coulisses" }
};

interface VideoConfig {
  title?: string;
  url?: string;
  kind?: string;
  date?: string;
  concert?: string;
  source?: string;
  description?: string;
}

export interface SiteVideo {
  title: string;
  url: string;
  kind: VideoKind;
  kindBadge: string;
  kindLabel: string;
  platform: string;
  date: string;
  description: string;
  /** Qui a publié la vidéo, si ce n'est pas le groupe (ex. le bar). */
  source?: string;
  thumbnail?: string;
  concert?: SiteEvent;
}

/** Une carte de la page vidéos : un concert et ses vidéos, ou une vidéo autonome. */
export interface VideoGroup {
  id: string;
  date: string;
  concert?: SiteEvent;
  /** Vidéos, la principale en premier. */
  videos: SiteVideo[];
  primary: SiteVideo;
  badge: string;
  /** Résumé des plateformes, ex. "Instagram · Facebook ×3". */
  platforms: string;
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

const videosRaw: SiteVideo[] = (videosConfig as VideoConfig[]).map((item, index) => {
  if (!item.url || !item.kind || !item.date) {
    throw new Error(`videos.json : vidéo #${index} incomplète ("url", "kind" et "date" sont requis).`);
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
  if (!item.title && !concert) {
    throw new Error(`videos.json : vidéo #${index}, "title" requis pour une vidéo sans concert.`);
  }

  const host = url.hostname.replace(/^www\./, "");
  const kind = item.kind as VideoKind;
  return {
    title: item.title?.trim() || "", // complété plus bas pour les vidéos sans titre d'un concert
    url: item.url,
    kind,
    kindBadge: VIDEO_KINDS[kind].badge,
    kindLabel: VIDEO_KINDS[kind].label,
    platform: PLATFORMS.find((p) => p.match.test(host))?.name ?? host,
    date: item.date,
    description: item.description || item.title || "",
    source: item.source?.trim() || undefined,
    thumbnail: youtubeThumbnail(url),
    concert
  };
});

/**
 * Ordre dans un concert : d'abord les vidéos publiées par le groupe (on maîtrise leur durée de vie),
 * la playlist complète en tête ; ensuite celles publiées par d'autres (lieu, public…).
 */
const rank = (video: SiteVideo) => (video.source ? 2 : 0) + (video.kind === "playlist" ? 0 : 1);

const concertsWithVideos = [...new Set(videosRaw.map((v) => v.concert).filter((c): c is SiteEvent => !!c))];

export const videoGroups: VideoGroup[] = [
  ...concertsWithVideos.map((concert) => {
    const list = videosRaw
      .map((video, index) => ({ video, index }))
      .filter(({ video }) => video.concert === concert)
      .sort((a, b) => rank(a.video) - rank(b.video) || b.video.date.localeCompare(a.video.date) || a.index - b.index)
      .map(({ video }) => video);

    // Titres automatiques "Extrait live 1, 2…" pour les vidéos sans titre
    const counters = new Map<VideoKind, number>();
    for (const video of list) {
      if (!video.title) {
        const n = (counters.get(video.kind) ?? 0) + 1;
        counters.set(video.kind, n);
        video.title = `${video.kindLabel} ${n}`;
        video.description ||= `${video.kindLabel} ${n} – ${concert.name}`;
      }
    }
    return makeGroup(`videos-concert-${concert.date}`, concert.date, list, concert);
  }),
  ...videosRaw.filter((video) => !video.concert).map((video, i) => makeGroup(`video-${video.date}-${i + 1}`, video.date, [video]))
].sort((a, b) => b.date.localeCompare(a.date));

function makeGroup(id: string, date: string, list: SiteVideo[], concert?: SiteEvent): VideoGroup {
  const primary = list[0];
  const allSameKind = list.every((v) => v.kind === primary.kind);
  const kinds = VIDEO_KINDS[primary.kind];
  const counts = new Map<string, number>();
  for (const v of list) counts.set(v.platform, (counts.get(v.platform) ?? 0) + 1);
  const platforms = [...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join(" · ");
  return {
    id,
    date,
    concert,
    videos: list,
    primary,
    badge: list.length > 1 && allSameKind ? kinds.badgePlural : kinds.badge,
    platforms
  };
}

/** Toutes les vidéos, toutes cartes confondues. */
export const videos: SiteVideo[] = videoGroups.flatMap((group) => group.videos);

/** Carte vidéo d'un concert (undefined s'il n'a pas de vidéo). */
export const videoGroupOfConcert = (event: SiteEvent) => videoGroups.find((group) => group.concert === event);

/** Vidéos d'un concert, la principale en premier. */
export const videosOfConcert = (event: SiteEvent) => videoGroupOfConcert(event)?.videos ?? [];

/** Lien vers une carte de la page vidéos. */
export const videoGroupHref = (group: VideoGroup) => `/concerts-videos/#${group.id}`;

export const featuredVideoGroups = videoGroups.slice(0, 3);
export const hasMoreVideoGroups = videoGroups.length > featuredVideoGroups.length;
