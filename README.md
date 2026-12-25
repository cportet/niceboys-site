# Nice Boys – site du tribute Guns N' Roses

Site vitrine du groupe **Nice Boys**, tribute band Guns N' Roses basé dans l'Ain (01).

| | |
|---|---|
| **Site en ligne** | https://niceboys.pages.dev (adresse officielle tant que le groupe n'a pas son propre domaine) |
| **Dépôt** | https://github.com/cportet/niceboys-site |
| **Hébergement** | Cloudflare Pages, projet `niceboys` |
| **Technologie** | [Astro](https://astro.build) 5, site 100 % statique, Node 22 |

> Ce fichier sert de mode d'emploi **pour les humains comme pour les IA** qui travaillent sur le site.
> Les règles de la section [Règles à respecter](#règles-à-respecter) sont obligatoires.

---

## Démarrer en local

```bash
npm ci            # installer les dépendances
npm run dev       # serveur de développement (http://localhost:4321)
npm run build     # build de production dans dist/ + génération du sitemap
npm run preview   # servir le build de dist/ (http://localhost:4321) — à utiliser pour tester avant une PR
```

Les statistiques (GoatCounter, Microsoft Clarity) ne se chargent pas sur `localhost`.
Pour les couper aussi ailleurs : `PUBLIC_ENABLE_THIRD_PARTY_SCRIPTS=false npm run build`.

---

## Organisation du projet

```
.github/workflows/deploy-pages.yml   Build + déploiement Cloudflare Pages + IndexNow
scripts/generate-sitemap.mjs         Génère dist/sitemap.xml après le build
scripts/indexnow.mjs                 Signale les pages à Bing & co (IndexNow)
public/                              Fichiers copiés tels quels à la racine du site
  sw.js, offline.html                PWA : service worker + page hors ligne
  site.webmanifest, *.png            PWA : manifeste et icônes
  6e60b811cfbd97b394f7259d9e1b4cd3.txt   Clé IndexNow — NE PAS SUPPRIMER
  BingSiteAuth.xml, googlec8c5….html     Vérifications Bing / Google — NE PAS SUPPRIMER
  images/group/                      Photos du groupe (miniature + grande version)
src/
  data/       Contenu éditable (concerts, photos, contact) + données structurées
  components/ Morceaux de pages réutilisables (header, footer, cartes, carrousel…)
  layouts/    BaseLayout.astro : <head> commun (SEO, réseaux sociaux, stats, PWA)
  pages/      Une page = un fichier (index.astro → /, groupe.astro → /groupe/…)
  styles/     styles.css : feuille de style unique
```

Le dossier `pub/` (ignoré par git) est une ancienne copie manuelle du site : ne jamais le committer.

---

## Mettre à jour le contenu

La plupart des mises à jour se font **uniquement dans `src/data/`**, sans toucher au code.

### Ajouter un concert — `src/data/events.json`

Ajouter un objet en tête de liste :

```json
{
  "name": "Nom de la salle ou de l'événement",
  "date": "2026-12-31",
  "status": "scheduled",
  "venueName": "Nom de la salle",
  "locationAddress": "Ville, Département, France",
  "info": "20h30 (horaire, entrée…) ou vide",
  "uiDay": "Jeu. 31 Décembre",
  "uiPlace": "📍 Ville (01)",
  "sourceUrl": "https://www.facebook.com/events/…",
  "description": "Concert Nice Boys - Tribute Guns N' Roses"
}
```

- `status` : `scheduled` (à venir), `completed` (passé), `cancelled`, `postponed`.
- `date` au format `AAAA-MM-JJ` ; `uiDay` et `uiPlace` sont les textes affichés.
- `info` : la **première heure** écrite (« 20h30 », « 21h ») devient l'heure de début pour Google (heure de Paris).
  Mettre l'heure du concert en premier (« 20h30 – entrée libre », pas « ouverture 19h, concert 21h »).
- `locationAddress` : `"Rue, CP Ville, Département, France"` ou `"Ville, Département, France"` (découpée en adresse structurée pour Google).
- `uiDay` est **vérifié au build** : jour de la semaine abrégé + numéro + mois (« Sam. 5 Décembre »).
  S'il ne correspond pas à `date`, le build échoue avec le texte attendu.
- Liens optionnels : `sourceUrl` = page **de l'événement** (bouton « Plus d'infos sur l'événement ») ;
  `venueUrl` = page **du lieu** (site ou Facebook du bar, bouton « Page du lieu »). Ne pas mettre la page du lieu dans `sourceUrl`.
  Sans aucun des deux, la carte s'affiche simplement sans lien.
- **Tous les concerts à venir** sont affichés sur l'accueil (« Prochain(s) rendez-vous »), calculés **au moment du build**.
- Un concert `scheduled` dont la date est passée est **automatiquement traité comme `completed`** (rebuild quotidien à 5h UTC) :
  il quitte l'accueil, rejoint les anciens événements et la liste « Déjà sur scène à… ». Rien à modifier à la main.
- Les vidéos du concert (playlist, extraits…) ne se mettent plus ici mais dans `src/data/videos.json` (voir ci-dessous).

### Pages des concerts — `/concerts/AAAA-MM-JJ-ville/`

Chaque concert de `events.json` a **automatiquement** sa page dédiée, avec une adresse fixe à partager
(ex. `/concerts/2026-12-05-taninges/`, la ville étant tirée de `uiPlace`). Rien à créer à la main.
On y trouve la date, le lieu, l'horaire, les liens, les boutons « Copier le lien » / « Partager »,
les vidéos du concert (la principale en grand, les autres en liste) et la navigation vers les concerts voisins.
Le titre des cartes de concert (accueil, anciens concerts) et le ticket « Voir le concert » des vidéos y mènent.
Chaque page a ses données structurées `MusicEvent` et figure dans le sitemap.

### Vidéos — `src/data/videos.json`

Une entrée par vidéo (ou par playlist / publication), liée ou non à un concert :

```json
{
  "title": "B'ART le QG – extraits du live",
  "url": "https://www.instagram.com/p/…/",
  "kind": "extrait",
  "date": "2026-12-05",
  "concert": "2026-12-05",
  "description": "Texte au survol (optionnel)"
}
```

- `kind` : `playlist` (concert complet), `extrait` (extrait live), `repete`, `clip`, `coulisses`.
- `date` : date de la vidéo (sert au tri, la plus récente en premier).
- `concert` (optionnel) : **date du concert** dans `events.json`. Elle crée les liens croisés :
  la carte du concert reçoit un talon « Voir la vidéo / N vidéos du concert », la carte vidéo un ticket « Voir le concert ».
  Sans `concert`, la vidéo est autonome (répète, clip…). Une date qui ne correspond à aucun concert fait échouer le build.
- Un concert peut avoir **plusieurs** vidéos (playlist, extraits postés à droite à gauche…) : elles sont regroupées
  sur **une seule carte** (« pile ») avec le nombre de vidéos et une liste dépliable ; le talon du concert reste un seul lien.
- `source` (optionnel) : qui a publié la vidéo si ce n'est pas le groupe (ex. `"B'ART le QG"`), affiché « posté par … ».
  Dans une pile, les vidéos **du groupe** passent en premier (la playlist complète en tête) et donnent la vignette ;
  celles publiées par d'autres viennent après, car le groupe ne maîtrise pas leur éventuelle suppression.
- `title` est facultatif pour une vidéo liée à un concert : sans titre, elle est nommée « Extrait live 1, 2… ».
- La plateforme (YouTube, Instagram, Facebook, TikTok) est déduite du lien. Un lien vers **une vidéo YouTube précise**
  affiche sa vraie miniature ; une playlist ou un autre site garde la vignette flammes.
- L'accueil montre les 3 vidéos les plus récentes, la page `/concerts-videos/` toutes.

### Photos du groupe — `src/data/group-photos.json`

Chaque photo a une miniature (`thumbnailImage`) et une grande version (`fullImage`) dans `public/images/group/`,
un `title` et un `alt` qui **décrivent réellement la photo** (lieu, date exacte).

### Contact booking — `src/data/contact.json`

Adresse e-mail et objet du mail de contact, utilisés partout sur le site.

### Membres du groupe

Un seul endroit : `src/data/members.json`. Il alimente les cartes de la page « Le groupe & booking » **et** les données structurées (JSON-LD `musicGroupMember`).

```json
{
  "name": "Prénom",
  "role": "Texte affiché (ex. Guitare lead)",
  "jobTitle": "Intitulé pour les moteurs (ex. Guitariste principal)",
  "photo": "/images/members/prenom.jpg",
  "links": ["https://www.instagram.com/…", "https://www.facebook.com/…"]
}
```

- `photo` : image carrée dans `public/images/members/` (400×400 px suffit). Vide = initiale sur fond de flammes.
- `links` : autant de profils perso que voulu ; l'icône est choisie d'après l'adresse (Facebook, Instagram, TikTok, YouTube, X, LinkedIn, SoundCloud, Spotify, sinon icône de lien).
- Ne mettre que des profils que la personne accepte d'afficher.

### Mentions légales

`src/pages/mentions.astro` : mettre à jour **à la main** la constante `lastUpdated` quand le contenu change.

---

## Déploiement

**Rien à faire à la main** : tout passe par GitHub Actions (`.github/workflows/deploy-pages.yml`).

| Déclencheur | Build + déploiement | Signal IndexNow |
|---|---|---|
| Push / fusion sur `main` (hors fichiers `.md`) | ✅ | ✅ |
| Lancement manuel (onglet *Actions* → *Run workflow*) | ✅ | ✅ |
| Tous les jours à 5h UTC | ✅ | ❌ (IndexNow ne veut que les vraies mises à jour) |
| Pull request vers `main` | ✅ en **prévisualisation** sur `https://<branche>.niceboys.pages.dev` (la prod n'est pas touchée) | ❌ |

- L'adresse de prévisualisation d'une PR est affichée dans le résumé du run (onglet *Actions*).
- Secrets GitHub requis : `CLOUDFLARE_API_TOKEN` (permission *Cloudflare Pages: Edit*) et `CLOUDFLARE_ACCOUNT_ID`.
- Les modifications de fichiers Markdown seuls (`*.md`, comme ce README) ne déclenchent pas de déploiement.
- Si un run échoue sans qu'aucun job n'ait démarré (raté côté GitHub) : *Actions* → *Re-run jobs*.
- **Google** ne participe pas à IndexNow : le sitemap est soumis dans Google Search Console.

---

## Règles à respecter

### Façon de travailler

1. **Récupérer la dernière version avant tout** (`git pull`) : le dépôt local peut être en retard.
2. Travailler sur une **branche** (`feat/…`, `fix/…`, `docs/…`), jamais directement sur `main`.
3. `npm run build` doit passer, puis **tester en local** avec `npm run preview` avant de créer la PR.
4. Une PR par sujet, description en français. La fusion dans `main` met le site en ligne.
5. Messages de commit en français, qui expliquent le **pourquoi**.
6. Ne rien casser : vérifier visuellement ordinateur **et** mobile.

### URL et SEO

- **Toutes les URL internes finissent par un slash** : `/groupe/`, pas `/groupe`.
  Cloudflare Pages sert `/groupe/` et redirige `/groupe` (308) : liens, `canonicalPath` et sitemap doivent utiliser le slash.
- **Un seul `<h1>` par page** : sur l'accueil c'est le nom du groupe (dans `SiteHeader`), sur les autres pages c'est le titre de la page (`<h1 class="page-title">`).
- Chaque page passe à `BaseLayout` un `title`, une `description` et un `canonicalPath` qui lui sont propres.
- Pas de meta `keywords` (ignorée par Google).
- Les textes doivent rester **locaux et concrets** (Ain, Lyon, Auvergne-Rhône-Alpes, lieux joués) : « Nice Boys » est aussi le titre d'une chanson des Guns N' Roses, le site doit se positionner sur « tribute Guns N' Roses + région ».

### Données structurées (JSON-LD)

- Tout passe par `src/data/schema.ts` et le composant `<JsonLd slot="head" data={…} />` :
  `buildWebSiteSchema()` + `buildMusicGroupSchema()` (accueil), `buildMusicGroupSchema()` (groupe),
  `buildMusicEventSchema()` (concerts), `buildBreadcrumbSchema()` (pages concert).
- Le groupe a un identifiant stable (`@id` `…/#groupe`) : les concerts y renvoient comme `performer`.
- `eventStatus` : uniquement des valeurs schema.org (`EventScheduled`, `EventCancelled`, `EventPostponed`…).
  `EventCompleted` **n'existe pas** : un concert passé reste `EventScheduled`.
- Vérifier après modification avec le [test des résultats enrichis](https://search.google.com/test/rich-results) et le [validateur schema.org](https://validator.schema.org/).
- **Jamais de données inventées ou fictives** (faux liens, faux membres, images inexistantes) : seulement les données réelles du site.
- Pas de chaîne YouTube dans `sameAs` tant que le groupe n'a pas sa propre chaîne (les vidéos actuelles sont sur une chaîne personnelle).

### Images

- Format léger : **WebP** pour les images du site, JPEG compressé pour les photos, PNG compressé pour les icônes.
- Toujours `alt` descriptif, `width` et `height` sur les `<img>`.
- Image de partage réseaux sociaux : `public/og-image.jpg` en 1200×630.

### PWA (installation + page hors ligne)

- `public/sw.js` **ne met en cache aucune page du site** (jamais de contenu périmé) : seulement `/offline.html` et le logo.
- Toute modification de `offline.html` ou de la liste précachée → **incrémenter `CACHE_NAME`** dans `sw.js`.
- Ne pas retirer `cleanResponse()` : Cloudflare redirige `/offline.html` vers `/offline`, et Chrome refuse d'afficher une réponse redirigée.
- Icônes : `android-chrome-*.png` (purpose `any`) et `maskable-*.png` (logo à 72 % sur fond noir) sont distinctes.
- `theme_color` du manifeste = `theme-color` du HTML (`#000000`).

### Fichiers à ne jamais supprimer

- `public/6e60b811cfbd97b394f7259d9e1b4cd3.txt` (clé IndexNow, son contenu = son nom sans `.txt`)
- `public/BingSiteAuth.xml`, `public/googlec8c5089c3155df10.html` et les balises de vérification dans `BaseLayout.astro`

---

## Changement de nom de domaine (le jour venu)

Remplacer `https://niceboys.pages.dev` dans :

- `astro.config.mjs` (`site`)
- `src/data/schema.ts` (`SITE_URL`)
- `src/layouts/BaseLayout.astro` (valeur de secours)
- `scripts/generate-sitemap.mjs` et `scripts/indexnow.mjs` (`SITE_URL`)
- `public/robots.txt` (ligne `Sitemap:`)

Puis : déclarer le domaine dans Cloudflare Pages, ajouter la nouvelle propriété dans Google Search Console et Bing Webmaster Tools,
et faire rediriger `niceboys.pages.dev` vers le nouveau domaine.

---

## Pour les assistants IA — résumé des consignes

- `git pull` d'abord ; branche dédiée ; `npm run build` ; laisser l'humain tester via `npm run preview` **avant** de créer la PR (sauf demande contraire explicite).
- Contenu = `src/data/*.json`. Ne pas dupliquer de contenu dans le code.
- URL internes avec slash final ; un seul `<h1>` par page ; `canonicalPath` propre à chaque page.
- JSON-LD uniquement via `src/data/schema.ts` + `JsonLd.astro`, avec des données réelles.
- Ne jamais mettre en cache les pages dans `sw.js` ; incrémenter `CACHE_NAME` si `offline.html` change ; garder `cleanResponse()`.
- Ne jamais supprimer la clé IndexNow ni les fichiers/balises de vérification ; ne jamais committer `pub/`.
- Ne jamais committer de secret (token Cloudflare, etc.) : ils vivent dans les secrets GitHub.
- Langue du site, des commits et des PR : **français**.
