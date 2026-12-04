// Membres du groupe : source unique pour les cartes de la page "Le groupe & booking"
// et pour les données structurées (JSON-LD musicGroupMember).
import membersConfig from "./members.json";

interface MemberConfig {
  name?: string;
  role?: string;
  jobTitle?: string;
  photo?: string;
  links?: string[];
}

export interface MemberLink {
  url: string;
  network: string;
  icon: string;
}

export interface Member {
  name: string;
  role: string;
  jobTitle: string;
  photo?: string;
  links: MemberLink[];
}

// Réseau reconnu d'après l'adresse du lien (icône Font Awesome + nom affiché)
const NETWORKS: { match: RegExp; network: string; icon: string }[] = [
  { match: /(^|\.)facebook\.com$/, network: "Facebook", icon: "fa-brands fa-facebook-f" },
  { match: /(^|\.)instagram\.com$/, network: "Instagram", icon: "fa-brands fa-instagram" },
  { match: /(^|\.)tiktok\.com$/, network: "TikTok", icon: "fa-brands fa-tiktok" },
  { match: /(^|\.)(youtube\.com|youtu\.be)$/, network: "YouTube", icon: "fa-brands fa-youtube" },
  { match: /(^|\.)(x\.com|twitter\.com)$/, network: "X", icon: "fa-brands fa-x-twitter" },
  { match: /(^|\.)linkedin\.com$/, network: "LinkedIn", icon: "fa-brands fa-linkedin-in" },
  { match: /(^|\.)soundcloud\.com$/, network: "SoundCloud", icon: "fa-brands fa-soundcloud" },
  { match: /(^|\.)spotify\.com$/, network: "Spotify", icon: "fa-brands fa-spotify" }
];

function toLink(url: string, memberName: string): MemberLink {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    throw new Error(`members.json : lien invalide pour ${memberName} : "${url}"`);
  }
  const known = NETWORKS.find((n) => n.match.test(host));
  return known ? { url, network: known.network, icon: known.icon } : { url, network: host, icon: "fa-solid fa-link" };
}

export const members: Member[] = (membersConfig as MemberConfig[]).map((item, index) => {
  if (!item.name || !item.role || !item.jobTitle) {
    throw new Error(`members.json : membre #${index} incomplet ("name", "role" et "jobTitle" sont requis).`);
  }
  return {
    name: item.name,
    role: item.role,
    jobTitle: item.jobTitle,
    photo: item.photo?.trim() || undefined,
    links: (item.links ?? []).map((url) => toLink(url.trim(), item.name!))
  };
});
