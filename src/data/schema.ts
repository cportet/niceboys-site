// Données structurées (JSON-LD schema.org) du site, construites à partir des données réelles
// (events.json, contact.json, members.json). Utilisées via le composant <JsonLd data={...} />.
import contactConfig from "./contact.json";
import { concertPath, eventStatusMap, eventsByDateDesc, type SiteEvent } from "./events";
import { members } from "./members";
import { videosOfConcert } from "./videos";

// Point unique à changer le jour où le groupe aura son propre nom de domaine
export const SITE_URL = "https://niceboys.pages.dev";
const SHARE_IMAGE_URL = `${SITE_URL}/og-image.jpg`;

// Identifiants stables : relient entre eux le site, le groupe et ses concerts d'une page à l'autre
const GROUP_ID = `${SITE_URL}/#groupe`;
const WEBSITE_ID = `${SITE_URL}/#site`;

/** Le groupe en référence courte (performer d'un concert, éditeur du site…). */
const groupRef = { "@type": "MusicGroup", "@id": GROUP_ID, name: "Nice Boys", url: `${SITE_URL}/` };

export type JsonLdObject = Record<string, unknown>;


// Pages officielles du groupe (Facebook, Instagram)
const GROUP_SAME_AS = ["https://www.facebook.com/profile.php?id=100046665590020", "https://www.instagram.com/_the_nice_boys_"];

// Membres : même source que les cartes de la page "Le groupe & booking" (members.json).
// Une page du groupe affichée sur la carte d'un membre n'est pas son profil perso :
// elle est exclue de son "sameAs" pour ne pas confondre la personne et le groupe.
const memberPersons = members.map((member) => {
  const sameAs = member.links.map((link) => link.url).filter((url) => !GROUP_SAME_AS.includes(url));
  return {
    name: member.name,
    jobTitle: member.jobTitle,
    ...(member.photo ? { image: new URL(member.photo, SITE_URL).toString() } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {})
  };
});

/**
 * Adresse structurée à partir de locationAddress, ex. :
 * "12 Grande Rue, 74440 Taninges, Haute-Savoie, France" → rue, code postal, ville, département, pays.
 * "Villefranche-sur-Saône, Rhône, France" → ville, département, pays.
 */
function buildPostalAddress(event: SiteEvent): JsonLdObject {
  const parts = event.locationAddress.split(",").map((part) => part.trim()).filter(Boolean);
  if (/^france$/i.test(parts[parts.length - 1] ?? "")) parts.pop();

  let postalCode: string | undefined;
  let locality = event.city;
  let cityIndex = parts.findIndex((part) => /^\d{5}\s/.test(part));
  if (cityIndex >= 0) {
    const match = parts[cityIndex].match(/^(\d{5})\s+(.+)$/)!;
    postalCode = match[1];
    locality = match[2];
  } else {
    cityIndex = parts.findIndex((part) => part.toLowerCase() === event.city.toLowerCase());
    if (cityIndex >= 0) locality = parts[cityIndex];
  }
  const street = cityIndex > 0 ? parts.slice(0, cityIndex).join(", ") : undefined;
  const region = cityIndex >= 0 ? parts[cityIndex + 1] : undefined;

  return {
    "@type": "PostalAddress",
    ...(street ? { streetAddress: street } : {}),
    ...(postalCode ? { postalCode } : {}),
    addressLocality: locality,
    ...(region ? { addressRegion: region } : {}),
    addressCountry: "FR"
  };
}

/** Lieu du concert (avec sa page officielle si connue). */
function buildPlace(event: SiteEvent): JsonLdObject {
  return {
    "@type": "Place",
    name: event.venueName,
    address: buildPostalAddress(event),
    ...(event.venueUrl ? { url: event.venueUrl } : {})
  };
}

/** Décalage horaire de la France à une date donnée : "+01:00" l'hiver, "+02:00" l'été. */
function parisOffset(date: string, hour: number): string {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", timeZoneName: "longOffset" })
    .formatToParts(new Date(`${date}T${String(hour).padStart(2, "0")}:00:00Z`))
    .find((part) => part.type === "timeZoneName")?.value;
  return name?.replace("GMT", "") || "+01:00";
}

/**
 * Date de début : avec l'heure quand "info" en donne une (première heure trouvée : "20h30", "21h"),
 * ex. "2026-12-05T20:30:00+01:00" ; sinon la date seule.
 */
function startDate(event: SiteEvent): string {
  const match = event.info.match(/\b([01]?\d|2[0-3])\s*h\s*([0-5]\d)?/i);
  if (!match) return event.date;
  const hour = Number(match[1]);
  const minutes = match[2] ?? "00";
  return `${event.date}T${String(hour).padStart(2, "0")}:${minutes}:00${parisOffset(event.date, hour)}`;
}

/** Autres pages décrivant le concert (événement Facebook, vidéos). */
function concertSameAs(event: SiteEvent): JsonLdObject {
  const urls = [event.sourceUrl, ...videosOfConcert(event).map((video) => video.url)].filter((url): url is string => !!url);
  return urls.length > 0 ? { sameAs: urls } : {};
}

const eventDescription = (event: SiteEvent) => (event.info ? `${event.description} — ${event.info}` : event.description);

/** Concert résumé, imbriqué dans le MusicGroup. */
function nestedEvent(event: SiteEvent): JsonLdObject {
  return {
    "@type": "MusicEvent",
    name: event.name,
    startDate: startDate(event),
    eventStatus: eventStatusMap[event.status],
    performer: { "@id": GROUP_ID },
    location: buildPlace(event),
    description: eventDescription(event),
    url: `${SITE_URL}${concertPath(event)}`,
    ...concertSameAs(event)
  };
}

/** Le groupe, avec ses membres, réseaux et concerts. */
export function buildMusicGroupSchema(): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "MusicGroup",
    "@id": GROUP_ID,
    name: "Nice Boys",
    genre: "Hard Rock",
    alternateName: "Nice Boys – Tribute Band Guns N' Roses",
    description:
      "Tribute band fidèle aux Guns N' Roses, basé dans l'Ain (Auvergne-Rhône-Alpes). Reprises live explosives avec Cédric au chant, Alexis & Trystan aux guitares, Laurent à la basse et Jimmy à la batterie. Disponibles pour jouer partout en Auvergne, Rhône, Alpes, région lyonnaise, ville de lyon et chez vous",
    url: `${SITE_URL}/`,
    image: `${SITE_URL}/images/group/group.jpg`,
    logo: `${SITE_URL}/logo.png`,
    keywords:
      "tribute Guns N' Roses, GnR tribute, Guns N' Roses live, Guns N' Roses cover band, tribute band, groupe rock, Auvergne-Rhône-Alpes, concert rock, Guns N' Roses, live, France, Ain, Lyon, Rhône, welcome to the jungle",
    areaServed: {
      "@type": "Place",
      name: "Auvergne-Rhône-Alpes, France"
    },
    // Contact booking (le "makesOffer" précédent, un Offer sans prix ni produit, n'était pas valide)
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "booking",
      email: contactConfig.bookingEmail,
      availableLanguage: "French"
    },
    foundingLocation: {
      "@type": "Place",
      name: "Ain, Auvergne-Rhône-Alpes, France"
    },
    musicGroupMember: memberPersons.map((member) => ({ "@type": "Person", ...member })),
    sameAs: GROUP_SAME_AS,
    event: eventsByDateDesc.map(nestedEvent),
    location: {
      "@type": "Place",
      name: "Ain",
      address: {
        "@type": "PostalAddress",
        addressRegion: "Auvergne-Rhône-Alpes",
        addressCountry: "FR"
      }
    }
  };
}

/** Un concert en MusicEvent autonome (format attendu par les résultats enrichis "Événements" de Google). */
export function buildMusicEventSchema(event: SiteEvent): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "MusicEvent",
    name: `Nice Boys – Tribute Guns N' Roses @ ${event.venueName}`,
    startDate: startDate(event),
    eventStatus: eventStatusMap[event.status],
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    description: eventDescription(event),
    image: [SHARE_IMAGE_URL],
    url: `${SITE_URL}${concertPath(event)}`,
    ...concertSameAs(event),
    location: buildPlace(event),
    performer: groupRef,
    organizer: {
      "@type": "Organization",
      name: event.venueName,
      ...(event.venueUrl ? { url: event.venueUrl } : {})
    }
  };
}

/** Le site lui-même : aide Google à afficher "Nice Boys" comme nom du site dans les résultats. */
export function buildWebSiteSchema(): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: "Nice Boys",
    alternateName: ["Nice Boys – Tribute Guns N' Roses", "Nice Boys Tribute GNR"],
    url: `${SITE_URL}/`,
    inLanguage: "fr-FR",
    publisher: { "@id": GROUP_ID }
  };
}

/** Fil d'Ariane (ex. Accueil › Anciens concerts › Rock Garage). Le dernier élément est la page elle-même. */
export function buildBreadcrumbSchema(items: { name: string; path: string }[]): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`
    }))
  };
}
