# ⌛ Musée 2046 — Les souvenirs du futur

> **Nuit de l'Info 2026 · 20e édition.** Le musée en ligne des réussites de l'Humanité entre **2006 et 2046** : vingt ans d'histoire bien réelle, et vingt ans de « souvenirs du futur » rapportés d'un voyage dans le temps, avant qu'ils ne s'effacent.

Un seul projet, le sujet national, dans lequel s'intègrent **les 5 défis partenaires** :

| Défi | Partenaire | Ce que nous avons fait | Où |
|---|---|---|---|
| 🏛️ **Sujet national** : le musée des réussites de l'Humanité | Nuit de l'Info | 38 œuvres, 6 salles, frise 2006-2046, 5 visites guidées, expo éphémère, accessibilité poussée | `client/`, `server/` |
| 🧭 **Copilote Responsable** | École polytechnique Sousse | **Mnémo** : copilote IA ciblé (trouver / comprendre), sources, confiance, limites, mode dégradé, clés côté serveur, page de transparence, 3 scénarios de test | [docs/COPILOTE.md](docs/COPILOTE.md) |
| 🐳 **Le dRAMe de la pénurie** | Hub de Montpellier | Image Docker `FROM scratch` de **≈ 365 Ko** (101 Ko compressés) avec un serveur HTTP en C de 25 Ko et des fichiers pré-gzippés ; fonctionne sans réseau | [docs/DOCKER.md](docs/DOCKER.md) |
| ☕ **Litha Coffee Loading** | Lycée Fulbert / Litha Espresso Chartres | Paquet npm **`litha-coffee-loader`** : Web Component accessible, déterminé / indéterminé, 3 boissons, vapeur, son optionnel, démo, tests, types TS | [packages/litha-coffee-loader](packages/litha-coffee-loader/README.md) |
| 🎤 **Pitch** | Lycée Paul Sabatier | « Le prompt de trop » : BD animée et narrée de 176 s (pas un diaporama) | [docs/PITCH.md](docs/PITCH.md) |
| 🎰 **All in sur l'expérience utilisateur** | UFR math-info Strasbourg | **Casino du Temps** : roue pilotée par un bandit manchot (Thompson sampling), pari contre une croupière IA calibrée, jetons de curiosité, salle secrète, 404 et Konami thématisés | [docs/CASINO.md](docs/CASINO.md) |

---

## Sommaire

1. [L'idée](#lidée)
2. [Démarrage rapide](#démarrage-rapide)
3. [Visite guidée des fonctionnalités](#visite-guidée-des-fonctionnalités)
4. [Architecture](#architecture)
5. [Structure du dépôt](#structure-du-dépôt)
6. [Configuration de l'IA](#configuration-de-lia)
7. [API du serveur](#api-du-serveur)
8. [Tests](#tests)
9. [Déploiement](#déploiement)
10. [Accessibilité, sécurité, sobriété](#accessibilité-sécurité-sobriété)
11. [Choix techniques](#choix-techniques)
12. [Rendus des défis](#rendus-des-défis)

---

## L'idée

Le sujet 2026 : *« en saisissant n'importe quoi dans le prompt d'une obscure IA, vous vous êtes retrouvé projeté vingt ans dans le futur… vos souvenirs du futur commencent déjà à s'effacer. »*

Notre réponse : un musée **ouvert à toutes et tous** qui mélange deux collections, toujours clairement distinguées :

- **● Faits historiques (2006-2026)** : CRISPR, le boson de Higgs, la première image d'un trou noir, les vaccins à ARN, AlphaFold, l'Accord de Paris, la réparation de la couche d'ozone… Contenu vérifié, daté, sourcé dans les fiches (« Qui ? »).
- **✦ Souvenirs du futur (2027-2046)** : la Grande Muraille Verte achevée, le paludisme éliminé, l'IA frugale qui tient dans un watt, les lunettes qui traduisent la langue des signes… Fiction optimiste, **toujours étiquetée** comme telle, souvent prolongement de recherches réelles (précisé dans la fiche).

Les souvenirs du futur s'estompent visuellement sur l'accueil tant qu'on ne les a pas visités : il faut les « sauver de l'oubli ».

## Démarrage rapide

Prérequis : **Node.js ≥ 20**. Aucune dépendance obligatoire (le SDK Anthropic est optionnel).

```bash
git clone https://github.com/Nawres2000/nuit-de-l-info.git
cd nuit-de-l-info
npm --prefix server install        # optionnel : seulement pour le mode IA avec Claude
npm start                          # http://localhost:3000
```

Sans clé d'API, le musée fonctionne entièrement et Mnémo répond en **mode sans IA**. Pour activer l'IA :

```bash
cp server/.env.example server/.env
# éditer server/.env : COPILOT_PROVIDER=anthropic + ANTHROPIC_API_KEY=...
#   (ou azure / openai / ollama, voir plus bas)
npm start
```

Avec Docker :

```bash
docker build -f Dockerfile.tiny -t musee2046:tiny .  && docker run --rm -p 8080:8080 musee2046:tiny   # ≈ 365 Ko, statique
docker build -t musee2046:full .                     && docker run --rm -p 3000:3000 --env-file server/.env musee2046:full   # avec IA
```

| URL | Contenu |
|---|---|
| `/` | Le musée |
| `/#/copilote` | Comment marche notre copilote ? |
| `/#/casino` | Le Casino du Temps |
| `/litha/demo/` | Démo du composant ☕ litha-coffee-loader |
| `/pitch/` | Le pitch de 3 minutes |

## Visite guidée des fonctionnalités

### 🏛️ Le musée (sujet national)
- **Accueil** : l'histoire du voyage dans le temps, la présentation de Mnémo et ses 3 requêtes de test, les 6 salles, les chefs-d'œuvre, les souvenirs qui s'effacent, l'exposition éphémère « 20 nuits de code » (2007 → 2026) et l'entrée du casino. Une jauge suit votre exploration.
- **Salles thématiques** (`#/salles`) : Santé & Vivant, Espace & Cosmos, Planète & Climat, Numérique & IA, Énergie & Matière, Société & Communs.
- **Fiches d'œuvres** (`#/oeuvre/:id`) : résumé, histoire, impact, version **facile à lire**, « Qui ? », **lecture à voix haute**, bouton « Mnémo, explique-moi », avis 👍 / 😐 (qui nourrit la Roue du Temps), navigation chronologique précédent / suivant.
- **Frise** (`#/frise`) : 2006 → 2046, filtrable par salle et par type, avec la ligne « Vous êtes ici · 2026 ».
- **Visites guidées** (`#/visites`) : « L'essentiel en 10 minutes », « Petits explorateurs (8-12 ans) » en langage simple, « Soigner le vivant », « Voyage vers 2046 », « Réparer la planète ». Lecteur pas à pas, flèches du clavier, narration.
- **Jetons de curiosité** : +1 par œuvre découverte, +3 par visite terminée.

### 🧭 Mnémo, le copilote responsable
Panneau latéral disponible partout : niveau d'explication, case « Mode sans IA », exemples, compteur de caractères. Chaque réponse affiche son **mode**, sa **confiance**, ses **sources**, ses **limites**, ses **avertissements**, le **nombre d'appels IA** et la latence. Détails : [docs/COPILOTE.md](docs/COPILOTE.md).

### 🎰 Le Casino du Temps
Roue du Temps (bandit manchot, explication du tirage, transparence des probabilités apprises), Pari Chrono contre Ada (croupière calibrée qui bluffe), salle secrète, avatars, code Konami, 404 « Rien ne va plus ». Détails : [docs/CASINO.md](docs/CASINO.md).

### ☕ litha-coffee-loader
Utilisé dans le musée à trois endroits : au **démarrage** (uniquement si le chargement dépasse 400 ms, pour éviter le flash), **en ligne dans Mnémo** pendant qu'il réfléchit, et avec le bouton **« ☕ Pause café »** du pied de page. Détails : [README du paquet](packages/litha-coffee-loader/README.md).

## Architecture

```
                ┌──────────────────────── Navigateur ─────────────────────────┐
                │  index.html + ES modules (aucun build, aucun framework)       │
                │  router (hash) · vues · a11y · store localStorage             │
                │  shared/ : text · retrieval (BM25) · guard · copilot-core  ◄──┼── même code
                │  casino/ : bandit (Thompson) · chrono (Ada)                   │
                │  vendor/litha-coffee-loader.js                                │
                └───────────────┬───────────────────────────────────────────────┘
                                │ fetch data/*.json  ·  POST /api/copilot (si serveur)
                ┌───────────────▼──────────────── Serveur Node (node:http) ─────┐
                │  app.js : routes API + statique (CSP, gzip, anti-traversée)    │
                │  copilot/service.js : garde-fou → BM25 → cache → LLM → vérif   │
                │     timeout · disjoncteur · stats · mode dégradé               │
                │  providers/ : anthropic (SDK officiel) · azure · openai · ollama│
                │  config.js : seules les variables d'environnement voient les clés│
                └────────────────────────────────────────────────────────────────┘
```

**Trois modes de déploiement, un seul front :**

| Mode | Copilote | Usage |
|---|---|---|
| `npm start` / image `full` | IA (si clé) sinon dégradé côté serveur | Démo complète |
| GitHub Pages | Dégradé dans le navigateur | Hébergement gratuit, toujours disponible |
| Image `tiny` (`FROM scratch`) | Dégradé dans le navigateur | Défi Docker, hors ligne |

## Structure du dépôt

```
.
├── client/                      # Front-end (servi tel quel)
│   ├── index.html · 404.html · manifest.webmanifest
│   ├── css/main.css             # Design system (thèmes nuit/jour, contraste, dyslexie)
│   ├── data/                    # exhibits.json (38 œuvres), rooms.json, tours.json
│   ├── js/
│   │   ├── app.js               # Démarrage, routes, easter eggs
│   │   ├── router.js · store.js · a11y.js · copilot.js
│   │   ├── shared/              # Code commun navigateur + serveur (garde-fou, BM25, réponses)
│   │   ├── casino/              # bandit.js (Thompson sampling), chrono.js (Ada)
│   │   └── views/               # home, collection, tours, casino, copilot-page, misc
│   ├── vendor/                  # Copie construite de litha-coffee-loader
│   └── test/                    # Tests (collection, recherche, garde-fou, casino)
├── server/                      # Backend Node.js sans framework
│   ├── src/ (index, app, http, config, data, copilot/{service,prompt,providers/})
│   ├── test/                    # Tests (pipeline copilote avec faux fournisseur, HTTP, sécurité)
│   └── .env.example
├── packages/litha-coffee-loader/  # Paquet npm (src, dist, types, demo, test, README)
├── pitch/                       # BD animée narrée (index.html, pitch.js, player.js)
├── docker/tiny/server.c         # Serveur HTTP statique minimal en C
├── Dockerfile · Dockerfile.tiny · .dockerignore
├── docs/                        # COPILOTE.md · CASINO.md · DOCKER.md · PITCH.md
└── .github/workflows/           # ci · pages · docker-publish · npm-publish
```

## Configuration de l'IA

Toutes les variables sont dans [`server/.env.example`](server/.env.example).

```bash
# Claude (par défaut : claude-opus-5-5, effort "low" pour la sobriété)
COPILOT_PROVIDER=anthropic
ANTHROPIC_API_KEY=...

# Azure OpenAI
COPILOT_PROVIDER=azure
AZURE_OPENAI_ENDPOINT=https://<ressource>.openai.azure.com
AZURE_OPENAI_API_KEY=...
AZURE_OPENAI_DEPLOYMENT=<déploiement>

# Modèle local open source (aucune donnée ne sort de la machine)
COPILOT_PROVIDER=ollama
COPILOT_MODEL=llama3.2

# Simuler une panne de l'IA
COPILOT_FORCE_DEGRADED=true
```

Autres réglages : `COPILOT_TIMEOUT_MS` (12000), `COPILOT_RATE_LIMIT_PER_MIN` (20), `COPILOT_CACHE_SIZE` (200), `COPILOT_EFFORT`, `COPILOT_FALLBACKS=off`, `PORT`, `TRUST_PROXY=true` (derrière un reverse proxy).

## API du serveur

| Méthode | Route | Description |
|---|---|---|
| `GET` | `/api/health` | `{ ok, copilot: "ia" \| "degrade" \| "circuit-ouvert", exhibits }` |
| `GET` | `/api/exhibits` | Collection complète (œuvres, salles, visites) |
| `GET` | `/api/copilot/info` | Transparence : modèle, données envoyées, limites, prompt système, statistiques en direct (sans secret) |
| `POST` | `/api/copilot` | `{ question, level?: "enfant"\|"standard"\|"expert", forceDegraded? }` → `{ mode, answer, sources[], confidence, warnings[], limits?, aiCalls, tour?, latencyMs }` |

## Tests

```bash
npm test
```

28 tests `node:test`, sans dépendance :
- **client** : intégrité de la collection (ids, salles, années cohérentes avec le type réel/fiction, visites), pertinence de la recherche, rejet des questions hors sujet, garde-fou, apprentissage du bandit, calibration d'Ada sur 5 000 manches ;
- **serveur** : les 3 scénarios du jury, validation des sources, cache, sobriété hors sujet, panne → mode dégradé, disjoncteur, timeout, masquage des données personnelles, en-têtes de sécurité, traversée de répertoires, absence de secrets dans `/api/copilot/info`, limite de taille et de débit ;
- **litha-coffee-loader** : logique pure, options, jalons d'annonce, géométrie des tasses, import sans DOM.

La CI GitHub Actions lance les tests, construit l'image `tiny`, publie sa taille et vérifie qu'elle sert le site.

## Déploiement

- **GitHub Pages** (statique) : le workflow `pages.yml` publie le musée, la démo du composant et le pitch à chaque push sur `main`. Activer une fois : *Settings → Pages → Source : GitHub Actions*.
- **Images Docker publiques** : `docker-publish.yml` pousse `ghcr.io/nawres2000/musee2046:tiny` et `:full` sur GitHub Container Registry. Rendre le paquet public dans *Packages → musee2046 → Package settings*.
- **Avec IA** : déployer l'image `full` sur n'importe quel hébergeur de conteneurs (Render, Fly.io, Azure Container Apps, Scaleway…) en définissant les variables d'environnement de l'IA comme secrets.
- **npm** : pousser un tag `litha-v1.0.0` avec le secret `NPM_TOKEN` (ou `npm publish` dans `packages/litha-coffee-loader`).

## Accessibilité, sécurité, sobriété

**Accessibilité** : liens d'évitement, navigation 100 % clavier, focus visible et géré à chaque changement de page, régions ARIA et annonces vocales, titres de page dynamiques, panneau ♿ (taille du texte 80-160 %, contraste renforcé, espacements de lecture, réduction des animations, thème jour/nuit/auto), version « facile à lire » de chaque œuvre, lecture à voix haute, niveaux d'explication du copilote, `prefers-reduced-motion`, cibles tactiles ≥ 44 px, responsive mobile.

**Sécurité** : clés uniquement côté serveur, CSP stricte (aussi en `<meta>` pour l'hébergement statique), aucun script inline, échappement systématique, garde-fou anti-injection, limites de taille et de débit, anti-traversée de répertoires (testé), aucun cookie ni traceur, données du visiteur uniquement en localStorage.

**Sobriété** : zéro framework, zéro police ou image externe (~38 Ko gzip pour tout le front), un seul appel IA au maximum par question, cache, pas d'historique envoyé, aucun appel hors sujet, effort de raisonnement minimal, image Docker de 365 Ko.

## Choix techniques

- **Vanilla JS + ES modules, sans build** : rapide, durable, lisible par un jury, déployable partout (même `FROM scratch`), et le même code (`client/js/shared`) sert au navigateur et au serveur.
- **`node:http` plutôt qu'Express** : surface d'attaque minimale, image plus légère, une seule dépendance optionnelle (le SDK officiel d'Anthropic).
- **RAG maison (BM25 + synonymes + intentions)** plutôt que des embeddings : déterministe, explicable, hors ligne, et suffisant pour 38 fiches. Il sert à la fois à choisir les fiches envoyées au LLM et au mode dégradé.
- **Confiance prudente** : la confiance affichée est la plus basse entre celle déclarée par le modèle et la pertinence mesurée par la recherche.
- **Hash router** : fonctionne sur n'importe quel hébergeur statique sans réécriture d'URL.

## Rendus des défis

| Défi | Lien à fournir |
|---|---|
| Sujet national + Copilote | URL GitHub Pages (ou de l'image `full` déployée) ; page « Comment marche notre copilote ? » : `/#/copilote` ; 3 scénarios : accueil et [docs/COPILOTE.md](docs/COPILOTE.md) |
| dRAMe de la pénurie | `ghcr.io/nawres2000/musee2046:tiny` + ce dépôt ([`Dockerfile.tiny`](Dockerfile.tiny)) — par mail à l'adresse du défi |
| Litha Coffee Loading | Ce dépôt, le paquet npm `litha-coffee-loader`, la démo `/litha/demo/`, le [README du paquet](packages/litha-coffee-loader/README.md), une vidéo de 60 s de la démo |
| Pitch | Dossier `pitch/` (ou vidéo enregistrée) dans un dossier **PITCH** + lien sur Discord |
| All in sur l'UX | Ce dépôt + [docs/CASINO.md](docs/CASINO.md) comme guide joint au mail |

## Licence

MIT — voir [LICENSE](LICENSE). Contenu historique rédigé par l'équipe ; les « souvenirs du futur » sont des fictions.
