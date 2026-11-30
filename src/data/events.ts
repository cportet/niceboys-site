import eventsConfig from "./events.json";

export type EventStatus = "scheduled" | "completed" | "cancelled" | "postponed";

interface SiteEventConfig {
  name?: string;
  date?: string;
  status?: EventStatus;
  venueName?: string;
  locationAddress?: string;
  info?: string;
  uiDay?: string;
  uiPlace?: string;
  sourceUrl?: string;
  venueUrl?: string;
  videoPlaylistUrl?: string;
  videoPlaylistName?: string;
  videoPlaylistTitle?: string;
  description?: string;
}

export interface SiteEvent {
  name: string;
  date: string;
  status: EventStatus;
  venueName: string;
  locationAddress: string;
  info: string;
  uiDay: string;
  uiPlace: string;
  sourceUrl?: string;
  venueUrl?: string;
  videoPlaylistUrl?: string;
  videoPlaylistName?: string;
  videoPlaylistTitle?: string;
  description: string;
}

export const eventStatusMap = {
  scheduled: "https://schema.org/EventScheduled",
  completed: "https://schema.org/EventCompleted",
  cancelled: "https://schema.org/EventCancelled",
  postponed: "https://schema.org/EventPostponed"
} as const;

// Date du build à minuit : sert à séparer concerts à venir et concerts passés
const today = new Date();
today.setHours(0, 0, 0, 0);

const FR_WEEKDAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const FR_MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** Vérifie que le texte affiché (ex. "Sam. 5 Décembre") correspond bien à la date (ex. 2026-12-05). */
function checkUiDay(date: string, uiDay: string, index: number) {
  const d = new Date(`${date}T00:00:00Z`);
  const expected = `${FR_WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${FR_MONTHS[d.getUTCMonth()]}`;
  if (uiDay.trim().toLowerCase().replace(/\s+/g, " ") !== expected) {
    throw new Error(`Event #${index} (${date}) : uiDay "${uiDay}" ne correspond pas à la date, attendu "${expected}" (majuscules libres).`);
  }
}

export const events: SiteEvent[] = (eventsConfig as SiteEventConfig[]).map((item, index) => {
  if (!item.name || !item.date || !item.status || !item.venueName || !item.locationAddress || !item.uiDay || !item.uiPlace) {
    throw new Error(`Invalid event config at index ${index}: missing required fields.`);
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || Number.isNaN(Date.parse(item.date))) {
    throw new Error(`Invalid event date at index ${index}: "${item.date}" (format attendu AAAA-MM-JJ)`);
  }

  checkUiDay(item.date, item.uiDay, index);

  // Un concert "scheduled" dont la date est passée est considéré comme terminé, sans action manuelle
  const status: EventStatus = item.status === "scheduled" && new Date(item.date) < today ? "completed" : item.status;

  return {
    name: item.name,
    date: item.date,
    status,
    venueName: item.venueName,
    locationAddress: item.locationAddress,
    info: item.info || "",
    uiDay: item.uiDay,
    uiPlace: item.uiPlace,
    sourceUrl: item.sourceUrl,
    venueUrl: item.venueUrl,
    videoPlaylistUrl: item.videoPlaylistUrl,
    videoPlaylistName: item.videoPlaylistName,
    videoPlaylistTitle: item.videoPlaylistTitle,
    description: item.description || "Concert Nice Boys - Tribute Guns N' Roses"
  };
});

export const eventsByDateDesc = [...events].sort((a, b) => b.date.localeCompare(a.date));
export const videoEvents = eventsByDateDesc.filter((event) => !!event.videoPlaylistUrl && event.videoPlaylistUrl.trim().length > 0);

/** Tous les concerts à venir, du plus proche au plus lointain. */
export const upcomingEvents = [...events]
  .filter((event) => event.status === "scheduled" && new Date(event.date) >= today)
  .sort((a, b) => a.date.localeCompare(b.date));

export const pastEvents = eventsByDateDesc.filter((event) => new Date(event.date) < today || event.status !== "scheduled");
export const featuredVideoEvents = videoEvents.slice(0, 3);
export const hasMoreVideoEvents = videoEvents.length > featuredVideoEvents.length;
