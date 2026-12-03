# 🎰 Défi « All in sur l'expérience utilisateur » — Guide pour le jury

> Document à joindre au mail (ou à coller dans le corps du mail) à destination du jury de l'UFR de mathématique et d'informatique de Strasbourg.

## Où se trouve la fonctionnalité et comment l'utiliser

- **Page :** `#/casino` (menu « Casino du Temps »), plus des points d'entrée sur l'accueil, sur chaque fiche d'œuvre (👍 / 😐) et à la fin des visites guidées.
- **Jetons de curiosité 🪙** (compteur dans l'en-tête) : on commence avec 10 ; +1 par nouvelle œuvre découverte, +3 par visite guidée terminée. Ils ne s'achètent pas et n'ont aucune valeur réelle.
- **🎡 La Roue du Temps** : cliquer « Faire tourner ». La roue s'arrête sur une salle et propose une œuvre pas encore vue. Donner son avis (👍 Bonne pioche / 😐 Bof). Ouvrir « Ce que l'algorithme sait de vous » pour voir les probabilités apprises.
- **🃏 Pari Chrono contre Ada** : une carte d'œuvre, une question (réalité ou souvenir du futur ? avant ou après 2016 ?), un indice de la croupière IA avec son niveau de confiance. On mise 1 à 5 jetons. La réponse renvoie vers la fiche de l'œuvre.
- **🔒 La salle secrète** : se déverrouille avec 15 jetons, ou avec le code Konami.

## Mécaniques de casino retenues et apport

| Mécanique | Détournement | Valeur pour l'utilisateur |
|---|---|---|
| Roue de la fortune | Choisit la prochaine salle à visiter | Lève la « paralysie du choix » face à 38 œuvres, fait découvrir des salles jamais visitées |
| Machine à sous / bandit manchot | Algorithme de recommandation qui porte son nom | Recommandations personnalisées et expliquées |
| Jetons | Récompense de l'exploration | Motive à lire des fiches et à finir les visites (gamification de l'apprentissage) |
| Pari / bluff | Quiz probabiliste contre une croupière qui bluffe | Fait mémoriser les dates et la frontière réel / fiction ; apprend à interpréter une probabilité |
| Jackpot / salle VIP | Salle secrète, easter egg | Récompense la curiosité |

Aucun argent réel n'intervient, à aucun moment (avertissement affiché en haut de la page).

## Où intervient l'IA

1. **Bandit manchot à échantillonnage de Thompson** (`client/js/casino/bandit.js`) — un algorithme d'apprentissage par renforcement. Chaque salle est un « bras » avec une loi Bêta(a, b) ; chaque 👍 sur une œuvre ou une suggestion incrémente a, chaque 😐 incrémente b. À chaque tour de roue, on tire un échantillon par salle et on prend le maximum : le système **exploite** vos goûts tout en continuant d'**explorer**. L'explication du tirage est affichée (« pourquoi cette salle ? »). Tout reste dans le navigateur.
2. **Ada, croupière IA parfaitement calibrée** (`client/js/casino/chrono.js`) — elle annonce une confiance p (55 à 95 %) et a raison avec une probabilité exactement p. La page affiche sa calibration mesurée (confiance annoncée vs justesse observée). C'est un écho pédagogique au copilote Mnémo, qui affiche lui aussi sa confiance : une IA honnête n'est pas une IA infaillible, c'est une IA dont la confiance veut dire quelque chose.
3. Le **copilote Mnémo** (LLM, avec mode dégradé) explique chaque œuvre proposée par la roue.

Tests automatisés : `client/test/casino.test.js` vérifie que le bandit apprend la salle préférée tout en explorant, et qu'Ada est calibrée à ±2 points sur 5 000 manches.

## Références casino supplémentaires (bonus)

1. **Page 404 thématisée** « Rien ne va plus ! » avec rouleaux de machine à sous 4 🍒 4 (route inconnue `#/nimporte` et vraie 404 serveur `/nimporte`).
2. **Code Konami** (↑ ↑ ↓ ↓ ← → ← → B A) n'importe où : « JACKPOT 2046 » 🎰 7️⃣7️⃣7️⃣, +7 jetons et ouverture de la salle secrète.
3. **Avatars de joueur thématisés** : chapeau haut-de-forme, cartes, dés, les quatre couleurs ♠ ♥ ♦ ♣, jeton…
4. **Salle secrète** des « inventions ratées du futur », dont « Le distributeur de RAM (2026) » (clin d'œil au défi Docker).
5. **Mode aléatoire** : la Roue du Temps elle-même, recommandation par tirage.
6. Le slogan du casino : « Rien ne va plus… sauf la curiosité ».
7. Le pitch reprend la mécanique (« une croupière IA qui bluffe… honnêtement »).

## Lancer le projet

- **En ligne :** lien GitHub Pages du dépôt (voir README) puis `#/casino`.
- **En local :** `npm start` puis http://localhost:3000/#/casino (Node ≥ 20, aucune dépendance obligatoire).
- **Docker :** `docker run -p 8080:8080 ghcr.io/nawres2000/musee2046:tiny` puis http://localhost:8080/#/casino.
