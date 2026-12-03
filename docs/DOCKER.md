# 🐳 Défi « Le dRAMe de la pénurie » — la plus petite image possible

## Résultat

| Image | Contenu | Taille sur disque | Taille compressée (registre) |
|---|---|---|---|
| `musee2046:tiny` (`Dockerfile.tiny`) | Musée complet (front, copilote en mode sans IA dans le navigateur, démo litha-coffee-loader, pitch) + serveur HTTP | **≈ 365 Ko** | **≈ 101 Ko** |
| `musee2046:full` (`Dockerfile`) | Idem + backend Node.js (copilote IA) | ≈ 243 Mo | ≈ 62 Mo |

Mesures réalisées avec `docker images` / `docker inspect -f '{{.Size}}'` (Docker 29). Le binaire du serveur pèse **25 Ko**.

## Les idées

1. **`FROM scratch`** : pas de distribution, pas de shell, pas de libc partagée. L'image ne contient que 2 choses : `/tiny-server` et `/www`.
2. **Un serveur HTTP écrit en C pour l'occasion** (`docker/tiny/server.c`, ~200 lignes) : compilé en statique avec **musl** et `-Os -flto -Wl,--gc-sections -s`. Pas de malloc, pas de stdio. Un processus forké par client, timeouts de 10 s, refus des `..`, des octets nuls et de toute méthode autre que GET/HEAD, en-têtes de sécurité (CSP, nosniff, X-Frame-Options).
3. **On ne stocke que du gzip** : chaque fichier texte est remplacé par sa version `gzip -9` et servi tel quel avec `Content-Encoding: gzip`. Le disque contient donc les octets compressés, jamais l'original.
4. **Un site sans dépendance** : pas de framework, pas de bundle, pas de police ni d'image externe (emoji + SVG inline). L'ensemble du front pèse ~38 Ko gzip.
5. **L'image contient bien le projet** : c'est le musée complet, y compris son copilote (en mode dégradé : la recherche BM25 tourne dans le navigateur, puisqu'aucun backend ni clé n'est présent).
6. **Sans Internet** : aucune ressource n'est chargée depuis l'extérieur (pas de CDN, pas de curl au démarrage). Test : `docker run --network none musee2046:tiny` démarre et sert le site.

## Construire et vérifier

```bash
docker build -f Dockerfile.tiny -t musee2046:tiny .
docker images musee2046:tiny
docker run --rm -p 8080:8080 musee2046:tiny   # http://localhost:8080
```

La construction télécharge seulement l'image `alpine` et les paquets `gcc musl-dev` (étape de compilation, absente de l'image finale). Le Dockerfile se trouve à la racine du dépôt : [`Dockerfile.tiny`](../Dockerfile.tiny).

## Publication sur un registre public

Le workflow [`.github/workflows/docker-publish.yml`](../.github/workflows/docker-publish.yml) publie à chaque push sur `main` :

- `ghcr.io/nawres2000/musee2046:tiny`
- `ghcr.io/nawres2000/musee2046:full` (`latest`)

Après le premier push, rendre le paquet public : GitHub → Packages → musee2046 → Package settings → Change visibility → Public.

## P = NP ?

Nous avons essayé. Le serveur a réduit sa RAM à zéro octet de tas, mais P et NP ont refusé de tenir dans 25 Ko. Bonus non réclamé. 🙃
