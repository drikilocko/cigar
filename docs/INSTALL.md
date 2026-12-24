# Installer Sea Cave

Sea Cave fonctionne de trois façons : **application web installable (PWA)**, **APK Android**, et **application iOS via TestFlight**.

---

## 1. Installer la PWA (le plus rapide, aucune boutique)

La PWA s'ouvre en plein écran, possède son icône sur l'écran d'accueil et fonctionne hors ligne une fois chargée.
Elle nécessite que le site soit servi en **HTTPS** (voir § 2).

### Android (Chrome, Edge, Samsung Internet)
1. Ouvrez l'adresse du site dans Chrome.
2. Allez dans **Réglages → Installer l'application** dans Sea Cave, puis touchez **Installer**
   — ou ouvrez le menu **⋮** de Chrome → **Installer l'application** / **Ajouter à l'écran d'accueil**.
3. Sea Cave apparaît dans le tiroir d'applications comme une app native.

### iPhone / iPad (Safari uniquement)
1. Ouvrez l'adresse du site dans **Safari**.
2. Touchez le bouton **Partager** (carré avec une flèche).
3. Choisissez **Sur l'écran d'accueil**, puis **Ajouter**.
4. Lancez Sea Cave depuis l'icône : l'app s'ouvre sans barre Safari.

> La localisation des dégustations demande l'autorisation du navigateur la première fois.
> Sur iPhone : Réglages → Confidentialité → Service de localisation → Sites Safari → « Lorsque l'app est active ».

### Ordinateur (Chrome / Edge)
Icône **Installer** dans la barre d'adresse, ou bouton **Installer** dans Réglages de Sea Cave.

---

## 2. Déployer la version web

```bash
npx expo export -p web      # génère le dossier dist/
npx serve dist              # test local (http://localhost:3000)
```

Le dossier `dist/` est un site statique (HTML pré-rendu + `manifest.json` + `sw.js`). Hébergez-le en HTTPS :

- **EAS Hosting** : `npx eas-cli@latest deploy` (puis `--prod` pour la production).
- **Netlify** : glissez-déposez `dist/` sur app.netlify.com, ou `npx netlify deploy --dir dist --prod`.
- **Vercel** : `npx vercel dist --prod`.

Conseils :
- Servez `sw.js` avec `Cache-Control: no-cache` pour que les mises à jour soient détectées.
- Les fichiers `/_expo/static/*` sont versionnés : cache long (`max-age=31536000, immutable`).
- Pour publier une mise à jour du cache hors ligne, changez `VERSION` dans `public/sw.js`.

---

## 3. Applications natives (EAS Build)

Prérequis : un compte Expo gratuit (`npx eas-cli@latest login`).

### Android — APK à installer directement
```bash
npx eas-cli@latest build -p android --profile preview
```
EAS fournit un lien / QR code pour télécharger l'**APK**. Sur le téléphone : autorisez « Installer des applications inconnues » pour le navigateur, puis ouvrez l'APK.

Pour le Play Store : `npx eas-cli@latest build -p android --profile production` (fichier AAB) puis `npx eas-cli@latest submit -p android`.

### iPhone — TestFlight / App Store
Un **compte Apple Developer** (99 $/an) est obligatoire pour installer une app native sur iPhone.
```bash
npx eas-cli@latest build -p ios --profile production
npx eas-cli@latest submit -p ios
```
L'app apparaît ensuite dans **TestFlight** ; invitez vos testeurs depuis App Store Connect.
Pour des appareils enregistrés uniquement (sans TestFlight) : `--profile preview` (distribution interne ad hoc).

### Build de développement
```bash
npx eas-cli@latest build --profile development -p android
npx expo start --dev-client
```

---

## Profils `eas.json`

| Profil | Usage | Sortie |
|---|---|---|
| `development` | Dev client, rechargement à chaud | APK / build iOS interne |
| `preview` | Test interne, installation directe | **APK** Android, iOS ad hoc |
| `production` | Stores | AAB Android, IPA iOS |
