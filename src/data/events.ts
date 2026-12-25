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
  description?: string;
}

export interface SiteEvent {
  /** Identifiant d'URL de la page du concert, ex. "2026-12-05-taninges". */
  slug: string;
  /** Ville, déduite de uiPlace ("📍 Taninges (74)" → "Taninges"). */
  city: string;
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
  description: string;
}

// Statut schema.org (JSON-LD). "EventCompleted" n'existe pas dans schema.org : un concert passé
// qui a bien eu lieu reste "EventScheduled" (c'est la date qui dit qu'il est passé).
export const eventStatusMap = {
  scheduled: "https://schema.org/EventScheduled",
  completed: "https://schema.org/EventScheduled",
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

/** "Ambérieu-En-Bugey" → "amberieu-en-bugey" */
function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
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

  const city = item.uiPlace.replace(/^📍\s*/u, "").replace(/\s*\([^)]*\)\s*$/u, "").trim();

  return {
    slug: `${item.date}-${slugify(city)}`,
    city,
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
    description: item.description || "Concert Nice Boys - Tribute Guns N' Roses"
  };
});

// Deux concerts le même jour dans la même ville : on refuse plutôt que de générer deux pages au même lien
{
  const seen = new Set<string>();
  for (const event of events) {
    if (seen.has(event.slug)) throw new Error(`Deux concerts ont la même adresse de page : /concerts/${event.slug}/`);
    seen.add(event.slug);
  }
}

/** Adresse de la page d'un concert. */
export const concertPath = (event: SiteEvent) => `/concerts/${event.slug}/`;

export const eventsByDateDesc = [...events].sort((a, b) => b.date.localeCompare(a.date));

/** Tous les concerts à venir, du plus proche au plus lointain. */
export const upcomingEvents = [...events]
  .filter((event) => event.status === "scheduled" && new Date(event.date) >= today)
  .sort((a, b) => a.date.localeCompare(b.date));

export const pastEvents = eventsByDateDesc.filter((event) => new Date(event.date) < today || event.status !== "scheduled");
