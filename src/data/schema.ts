// Données structurées (JSON-LD schema.org) du site, construites à partir des données réelles
// (events.json, contact.json, members.json). Utilisées via le composant <JsonLd data={...} />.
import contactConfig from "./contact.json";
import { concertPath, eventStatusMap, eventsByDateDesc, type SiteEvent } from "./events";
import { members } from "./members";
import { videosOfConcert } from "./videos";

// Point unique à changer le jour où le groupe aura son propre nom de domaine
export const SITE_URL = "https://niceboys.pages.dev";
const SHARE_IMAGE_URL = `${SITE_URL}/og-image.jpg`;

export type JsonLdObject = Record<string, unknown>;

const bookingMailto = `mailto:${contactConfig.bookingEmail}?subject=${encodeURIComponent(contactConfig.bookingSubject)}`;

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

/** Lieu du concert (avec sa page officielle si connue). */
function buildPlace(event: SiteEvent): JsonLdObject {
  return {
    "@type": "Place",
    name: event.venueName,
    address: event.locationAddress,
    ...(event.venueUrl ? { url: event.venueUrl } : {})
  };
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
    startDate: event.date,
    eventStatus: eventStatusMap[event.status],
    performer: {
      "@type": "MusicGroup",
      name: "Nice Boys"
    },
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
    name: "Nice Boys",
    genre: "Hard Rock",
    alternateName: "Nice Boys – Tribute Band Guns N' Roses",
    description:
      "Tribute band fidèle aux Guns N' Roses, basé dans l'Ain (Auvergne-Rhône-Alpes). Reprises live explosives avec Cédric au chant, Alexis & Trystan aux guitares, Laurent à la basse et Jimmy à la batterie. Disponibles pour jouer partout en Auvergne, Rhône, Alpes, région lyonnaise, ville de lyon et chez vous",
    url: SITE_URL,
    image: `${SITE_URL}/images/group/group.jpg`,
    keywords:
      "tribute Guns N' Roses, GnR tribute, Guns N' Roses live, Guns N' Roses cover band, tribute band, groupe rock, Auvergne-Rhône-Alpes, concert rock, Guns N' Roses, live, France, Ain, Lyon, Rhône, welcome to the jungle",
    areaServed: {
      "@type": "Place",
      name: "Auvergne-Rhône-Alpes, France"
    },
    makesOffer: {
      "@type": "Offer",
      availability: "https://schema.org/InStock",
      url: bookingMailto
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
    startDate: event.date,
    eventStatus: eventStatusMap[event.status],
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    description: eventDescription(event),
    image: [SHARE_IMAGE_URL],
    url: `${SITE_URL}${concertPath(event)}`,
    ...concertSameAs(event),
    location: buildPlace(event),
    performer: {
      "@type": "MusicGroup",
      name: "Nice Boys",
      url: `${SITE_URL}/`
    },
    organizer: {
      "@type": "Organization",
      name: event.venueName
    }
  };
}
