# Sea Cave — Cave à cigares

Application Expo (SDK 58, expo-router, TypeScript) — MVP **local-first** (zustand + AsyncStorage), Supabase en phase 2.

## Lancer

```bash
npm install
npx expo start          # puis : a (Android), i (iOS), w (web) — ou scanner le QR avec Expo Go
npx expo export -p web  # build web/PWA statique dans dist/
```

## Mode PC (recommandé pour tester)

```bash
npm run pc          # build web + serveur local + ouvre le navigateur
npm run pc:serve    # relance le serveur sans rebuild
```

- Sur un écran d'ordinateur, l'app s'affiche dans un iPhone (coins continus « squircle » comme l'écran d'un vrai iPhone). Bouton « Plein écran » pour l'afficher sans cadre.
- Le même serveur est accessible depuis un téléphone du même Wi-Fi (`http://<ip-du-pc>:5055`).

## Scan IA

Bouton « + » → **Scanner un cigare** (ou accueil). La photo est réduite à 1280 px, envoyée au serveur local, qui demande à Claude (`claude-opus-5-6`, sortie JSON structurée) d'identifier le cigare. Résultat : fiche complète + « Ajouter à ma cave » pré-rempli.

La clé reste sur le serveur, jamais dans l'app. Copiez `.env.example` en `.env` et renseignez `ANTHROPIC_API_KEY` (clé créée sur https://platform.claude.com), puis relancez `npm run pc`. Plus tard, la route `/api/scan` deviendra une Edge Function Supabase (même contrat).

Avec Expo Go, le téléphone appelle `http://<ip-du-pc>:5055/api/scan` (ou `EXPO_PUBLIC_API_URL`) : laissez `npm run pc:serve` tourner sur le PC.

## Navigation (4 onglets + bouton central)

| Onglet | Contenu |
|---|---|
| **Accueil** | Valeur de la cave, « Que fumer ce soir ? », alertes humidor, prêts à déguster, dernières dégustations |
| **Découvrir** | Recherche catalogue, assistant « cigare parfait », mieux notés, guides (Cigare 101, formats, capes, ring gauge) |
| **＋** | Noter une dégustation · Ajouter un cigare · Nouvel humidor · Trouver mon cigare |
| **Ma cave** | Grille photo, filtres/tri, horloge de repos, lots, humidors (humidité, température, courbe) |
| **Journal** | Chronologie, **lieux de dégustation**, saveurs favorites, statistiques |

## Localisation
Chaque dégustation enregistre la position (expo-location) et le nom du lieu (géocodage inverse natif ; sur le web : OpenStreetMap Nominatim). Désactivable dans Réglages.

## Installation comme une app
Voir [docs/INSTALL.md](docs/INSTALL.md) : PWA (Android Chrome « Installer », iPhone Safari « Sur l'écran d'accueil ») et builds natifs EAS (`eas.json`, profil `preview` = APK Android).

## Structure
```
src/app/          écrans (expo-router)
src/components/   UI partagée (ui/, cellar/, discover/, journal/)
src/store/        état local (zustand persist)
src/data/         catalogue, démo, guides, moteur de recommandation
src/lib/          format, localisation, PWA
supabase/schema.sql  schéma phase 2 (RLS) — non branché
```
