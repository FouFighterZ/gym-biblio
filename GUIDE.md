# Gym Masterclass : guide

(L'app s'appelait « Gym Biblio » : le dossier `GymBiblio`, le dépôt `gym-biblio`, l'adresse du site et les noms internes gardent l'ancien nom, pour ne rien perdre.)

Application web installable (PWA) pour iPad : bibliothèque d'éléments de gymnastique,
utilisable **hors ligne**, sans compte, sans serveur, sans traceur.

---

## 1. Comment c'est construit

| Fichier | Rôle |
|---|---|
| `index.html` | La page unique de l'app |
| `css/app.css` | L'apparence (couleurs par agrès, clair/sombre, grands boutons) |
| `js/app.js` | Les écrans : bibliothèque, fiche, espace entraîneur, modification, sauvegarde |
| `js/db.js` | Le stockage sur l'iPad (IndexedDB) |
| `js/player.js` | Le lecteur vidéo (boucle, ralenti, image par image) |
| `js/media.js` | L'import des photos/vidéos et les miniatures |
| `js/figures.js` | Les dessins de chaque mouvement (petit bonhomme dessiné par l'app, sans fichier image) |
| `fonts/` | Les polices Outfit (titres) et Inter (texte), copiées dans l'app (licence libre OFL, fichiers `OFL-*.txt`) |
| `outils/planche.html` | Outil de contrôle : affiche tous les dessins sur une page (pas utilisé par l'app) |
| `js/tar.js` | Le fichier de sauvegarde (format TAR, ouvrable avec 7-Zip sur PC) |
| `sw.js` | Le « service worker » : copie de l'app sur l'iPad pour le mode avion |
| `data/seed.json` | Les 25 éléments de départ (importés une seule fois) |

**Données sur l'iPad (IndexedDB)** : `elements` (fiches), `media` (vidéos/photos),
`thumbs` (miniatures), `links` (ressources entraîneur), `settings` (code, etc.).

**Règles importantes :**
- Le contenu de départ n'est importé **qu'au premier lancement**. Ensuite l'app ne touche plus jamais à tes fiches.
- Le code entraîneur n'est pas stocké en clair (seulement une empreinte). Il se reverrouille à chaque fermeture de l'app.
- La page interdit tout chargement depuis un autre site (règle de sécurité dans `index.html`).
- Les liens « Ressources entraîneur » ne sont que des liens : rien n'est téléchargé.

---

## 2. Limites de Safari / iPadOS à connaître

- **Quota** : depuis iPadOS 17, une app web peut utiliser jusqu'à environ **60 % du disque**
  (même quota installée sur l'écran d'accueil ou ouverte dans Safari). Sur ton iPad 128 Go,
  la place réelle dépend de ce qui est libre : l'espace « Disponible » est affiché dans l'espace entraîneur.
- **Effacement des données** : dans Safari (onglet normal), les données d'un site non visité
  depuis 7 jours peuvent être effacées. **Ce n'est pas le cas pour une app installée sur l'écran
  d'accueil.** Il faut donc **toujours ouvrir l'app depuis son icône**, jamais depuis Safari.
  L'app demande en plus le « stockage permanent ».
- **Risques qui restent** : supprimer l'icône de l'app efface ses données ; « Effacer historique
  et données de sites » dans Réglages > Safari aussi ; un iPad presque plein peut faire du ménage.
  👉 **D'où la sauvegarde régulière.**
- **Vidéos de Safari et de l'app = deux mondes séparés** : l'app installée a ses propres données.
  Si tu testes dans Safari, ce que tu y mets n'apparaîtra pas dans l'app installée.
- **Taille des vidéos** : vise **10 à 40 secondes en 1080p** (Réglages > Appareil photo > Enregistrement
  vidéo > 1080p à 30 i/s). Une vidéo 4K de 30 s pèse 150 à 350 Mo ; en 1080p, 30 à 60 Mo.
  Au-delà de ~500 Mo par vidéo, l'import et la sauvegarde deviennent lents et fragiles.
- **La sauvegarde** passe par le menu Partager de l'iPad. Avec beaucoup de vidéos (plusieurs Go),
  ça peut être lent ; garde de la place libre sur iCloud Drive ou « Sur mon iPad ».
- **Adresse du site** : les données sont liées à l'adresse de l'app. **Ne change jamais d'hébergement**
  (ou alors : sauvegarde, change, restaure).
- **Code oublié** : il n'y a pas de « code oublié ». Note ton code quelque part en lieu sûr.

---

## 3. Mettre l'app en ligne (gratuit, GitHub Pages) depuis ton PC

Tu n'as besoin que d'un navigateur. Pas de programme à installer.

1. Va sur **https://github.com/signup** et crée un compte gratuit (une adresse e-mail suffit).
2. En haut à droite, clique **+** puis **New repository**.
   - *Repository name* : `gym-biblio`
   - Coche **Public** (obligatoire pour le gratuit ; seul le code de l'app est public,
     **jamais tes vidéos ni les données des enfants**, qui restent sur l'iPad).
   - Clique **Create repository**.
3. Sur la page qui s'affiche, clique le lien **uploading an existing file**.
4. Ouvre le dossier `C:\Users\theov\Documents\GymBiblio` dans l'Explorateur Windows,
   sélectionne **tout son contenu** (Ctrl+A : `css`, `data`, `icons`, `js`, `index.html`,
   `manifest.webmanifest`, `sw.js`, ce guide) et **glisse-le** dans la page GitHub.
   Attends que tous les fichiers soient listés, puis clique **Commit changes**.
5. Va dans **Settings** (onglet du dépôt) > **Pages** (menu de gauche).
   Sous *Build and deployment* : *Source* = **Deploy from a branch**, *Branch* = **main** et **/(root)**, puis **Save**.
6. Attends 1 à 2 minutes et recharge la page : l'adresse apparaît, du type
   **https://TON-NOM.github.io/gym-biblio/**. Ouvre-la sur le PC pour vérifier.

### Installer sur l'iPad
1. Sur l'iPad, **avec le wifi**, ouvre cette adresse dans **Safari**.
2. Touche **Partager** (carré avec flèche) > **Sur l'écran d'accueil** > **Ajouter**.
3. Ouvre l'app **depuis la nouvelle icône**. Attends quelques secondes (elle se copie pour le hors-ligne).
4. Touche « Entraîneur » (en bas de l'accueil), choisis ton code, puis « Espace entraîneur ». Dans l'espace entraîneur, vérifie « Stockage permanent accordé » ;
   sinon touche « Demander le stockage permanent ».

### Mettre à jour l'app plus tard (automatique)
Plus besoin d'aller sur GitHub : ce dossier est relié à ton dépôt `FouFighterZ/gym-biblio`.
1. Quand Claude modifie l'app, il la publie lui-même (script `publier.ps1`).
   Tu peux aussi publier toi-même : **double-clic sur `publier.cmd`** dans ce dossier.
   Le numéro de version change tout seul.
2. Attends 1 à 2 minutes (GitHub met le site à jour).
3. Sur l'iPad (avec wifi), ouvre l'app ou reviens dedans : la nouvelle version s'installe et s'affiche toute seule en quelques secondes. Si tu es en train de modifier une fiche, une barre verte « Nouvelle version prête » attend que tu aies fini (ou que tu la touches).
   Tes fiches, vidéos et thèmes ne sont pas touchés.

---

### Organisation de la bibliothèque
- Accueil : « Choisis ton agrès », la recherche dans toute la bibliothèque, puis deux groupes de tuiles :
  **Les agrès** (Sol, Barres, Poutre, Saut, Trampo) et **Se préparer** (Échauffements, Préparation physique,
  Souplesse et étirements). Mêmes couleurs et pictogrammes que la version en ligne.
- Échauffements : 10 exercices de départ (course, gammes, articulations, jeu du chat), rangés en 4 thèmes
  (Cardio, Articulations, Gammes, Jeux). Ajoutés une seule fois ; tu peux les modifier ou en créer d'autres.
- Page d'un agrès : bouton « ◀ Agrès », une **barre de recherche** (seulement dans cet agrès, la liste se filtre
  pendant qu'on tape), les filtres de difficulté (5 pastilles, de la verte « très facile » à la rouge « très difficile »), puis une rangée de **thèmes** à faire défiler.
- Thèmes : à gérer dans l'espace entraîneur (« 🏷️ Thèmes ») ; chaque fiche coche ses thèmes dans « ✏️ Modifier ».
  En mode entraîneur, « Sans thème » liste les exercices pas encore rangés.
- Difficulté de chaque exercice : de ★ (très facile) à ★★★★★ (très difficile).
  Une page n'affiche que les niveaux qu'elle contient.
- Fiche : encadré **« Vidéos Gymneo »** en haut à droite (liens vers les formations, internet et compte Gymneo
  nécessaires). Sur la liste, le badge « ▶ Gymneo » signale les fiches qui en ont. Les liens se modifient dans
  « ✏️ Modifier » > « Vidéos Gymneo » (une ligne par lien : titre | adresse).
- Dessins : chaque carte et chaque fiche montre un petit bonhomme qui fait le mouvement (choisi d'après le nom
  de l'exercice). Dès que tu ajoutes une photo ou une vidéo, elle **remplace** le dessin.
  Pour voir tous les dessins d'un coup sur le PC : `outils/planche.html` (ex. `outils/planche.html?a=poutre`).

## 4. Tests à faire sur l'iPad

Coche au fur et à mesure et note ce qui ne va pas.

**Installation et hors ligne**
- [ ] Installer l'app (section 3), l'ouvrir une fois depuis l'icône avec le wifi.
- [ ] Passer en **mode avion**. Fermer l'app (balayer vers le haut dans le sélecteur d'apps), la rouvrir : la bibliothèque s'affiche, « ✈️ Hors ligne » apparaît en bas de l'accueil.
- [ ] En mode avion : filtres Sol / Poutre / Barres / Saut, filtres de difficulté (5 pastilles de couleur), recherche « equilibre » (sans accent) trouve « Planche (équilibre…) ».

**Vidéo**
- [ ] Wifi ou non : « Entraîneur » > code > ouvrir « Roulade avant » > ✏️ Modifier > « Ajouter depuis Photos ou Fichiers » > choisir une vidéo de 30 s. La taille et la durée s'affichent, avec une miniature.
- [ ] Mode avion, fermer et rouvrir l'app, ouvrir « Roulade avant » : la vidéo se lit, en boucle.
- [ ] Ralenti 0,25× et 0,5×, puis ⏸ et ⏮ / ⏭ image par image.
- [ ] Ajouter une photo (HEIC de l'appareil photo) et une vidéo depuis l'app Fichiers. Changer l'ordre avec ▲▼.

**Dessins et polices**
- [ ] Les cartes et les fiches sans vidéo montrent un dessin du mouvement ; après l'ajout d'une vidéo, la miniature de la vidéo le remplace (première image qui n'est pas noire).
- [ ] En mode avion, les titres gardent la police arrondie (Outfit).

**Fiche élève**
- [ ] Cocher tous les critères : « Bravo ! » apparaît. Revenir puis rouvrir la fiche : les coches sont vides.

**Sauvegarde / restauration**
- [ ] Espace entraîneur > « 1. Préparer la sauvegarde » > « 2. Enregistrer le fichier » > **Enregistrer dans Fichiers** > iCloud Drive (ou Sur mon iPad).
- [ ] Supprimer un élément (✏️ Modifier > 🗑 Supprimer l'élément).
- [ ] « Restaurer une sauvegarde… » > choisir le fichier `.tar` > confirmer : l'élément revient avec ses vidéos.

**Entraîneur**
- [ ] Mauvais code 3 fois : l'app bloque 30 s.
- [ ] Ajouter un lien dans « Ressources entraîneur » ; en mode avion, le message « Pas de connexion » s'affiche.
- [ ] Créer un nouvel élément, le modifier, le supprimer.
- [ ] Fermer l'app et la rouvrir : le mode entraîneur est reverrouillé (le bouton affiche de nouveau « Entraîneur »).

**Accès guidé et affichage**
- [ ] Activer l'Accès guidé dans l'app : tout reste utilisable (filtres, fiches, vidéos).
- [ ] Tourner l'iPad en portrait puis en paysage ; passer l'iPad en mode sombre.
