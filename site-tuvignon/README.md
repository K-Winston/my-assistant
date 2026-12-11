# Site Tuvignon

Site d'une page pour Tuvignon, boucher artisan à Tarascon : renfort en boucherie,
traiteur et événements, camion rôtissoire (bientôt).

Le site tient en fichiers statiques (HTML, CSS, un peu de JavaScript), sans outil à
installer. Tout ce qui est mis en ligne se trouve dans le dossier `public/`, prêt pour
Hostinger.

## Voir le site sur son ordinateur

```sh
cd site-tuvignon/public
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000 dans le navigateur.

## Mise en ligne sur Hostinger

Seul le **contenu** du dossier `public/` va sur le serveur, fichier caché `.htaccess`
compris. Le dossier `tests` et ce fichier restent sur l'ordinateur.

Il faut d'abord un site dans hPanel, rattaché au nom de domaine (ou à l'adresse
provisoire que Hostinger propose). Ensuite, deux façons de déposer les fichiers :

**Avec l'outil en ligne de commande de Hostinger** (le plus simple pour les mises à jour) :

```sh
hostinger auth login                                   # une seule fois : connexion au compte
hostinger up site-tuvignon/public --domain votre-domaine.fr --dry-run   # montre ce qui sera fait
hostinger up site-tuvignon/public --domain votre-domaine.fr
```

Chaque envoi remplace tous les fichiers du site par ceux de `public/`.
Installation de l'outil : https://github.com/hostinger/api-cli

**Avec le gestionnaire de fichiers de hPanel** :

1. Faire une archive du contenu de `public/` (la commande garde le fichier caché
   `.htaccess`, que le Finder de macOS ne montre pas) :
   ```sh
   cd site-tuvignon/public && zip -r ../tuvignon.zip .
   ```
2. Dans hPanel, ouvrir le gestionnaire de fichiers du site, aller dans `public_html`,
   supprimer `default.php` (la page d'attente de Hostinger), envoyer `tuvignon.zip`,
   puis l'extraire sur place et supprimer l'archive.

Après la première mise en ligne :

- Le certificat HTTPS gratuit de Hostinger s'installe quand le domaine pointe vers
  l'hébergement ; tant qu'il manque, le navigateur affiche une alerte.
- Vérifier que `http://` et `www.` mènent bien à `https://votre-domaine.fr/`.
- Remplacer l'adresse de l'image de partage par l'adresse complète (voir plus bas).

### Ce que fait le fichier `.htaccess`

- envoie tous les visiteurs vers `https://` et vers l'adresse sans `www` ;
- demande au navigateur de vérifier la page, les styles et les scripts à chaque visite,
  pour qu'une mise à jour s'affiche tout de suite ; les images sont gardées 7 jours,
  les polices un an. Une photo remplacée sous le même nom peut donc rester l'ancienne
  jusqu'à 7 jours chez un visiteur déjà venu : lui donner un nouveau nom évite cela ;
- interdit l'affichage du site dans un cadre (iframe) et la liste des fichiers d'un
  dossier, bloque caméra, position et micro (inutiles ici), et ne transmet aux autres
  sites que le nom de domaine d'où vient le visiteur.

Ces réglages ont été vérifiés sur Apache 2.4, dont le serveur LiteSpeed de Hostinger
reprend les règles pour ce fichier.

## Vérifier le site

Le dossier `tests` contrôle la page dans Chromium : HTML valide (html-validate),
accessibilité (axe-core), menu sur téléphone et ordinateur, clavier, formulaire et lien
`mailto:`, mouvement réduit, page sans JavaScript, navigateurs sans `popover`. Il faut
Node.js 18 ou plus récent.

```sh
cd site-tuvignon/tests
npm install
npx playwright install chromium
npm test
```

## À compléter avant la mise en ligne

Les principaux endroits sont signalés par un commentaire `À FAIRE` dans
`public/index.html`. Les textes en attente sont aussi visibles sur la page : en
italique souligné de tirets, entre crochets (classe `a-completer`). Le site reste sur
l'adresse temporaire tant qu'il en reste. Les questions à poser à Florian sont dans
`QUESTIONS-FLORIAN.md`. Pour le téléphone et l'e-mail, le plus sûr est un
rechercher-remplacer sur tout le fichier : chaque valeur provisoire apparaît plusieurs
fois.

| Quoi | Où | Valeur provisoire à remplacer |
|------|----|-------------------|
| Numéro de téléphone (texte et liens `tel:`) | en-tête, accueil, contact, messages du formulaire, message sans JavaScript, fiche JSON-LD | `06&nbsp;XX&nbsp;XX&nbsp;XX&nbsp;XX` (garder les `&nbsp;` entre les paires de chiffres) et `+33XXXXXXXXX` |
| Adresse e-mail | attribut `data-adresse` du formulaire, lien e-mail, messages du formulaire, message sans JavaScript, fiche JSON-LD | `contact@tuvignon.example` |
| Prix « à partir de », autre spécialité | section Spécialités | `[prix à compléter]`, `[Autre spécialité à compléter]` |
| Portrait de Florian | section Qui je suis | cadre `.photo-a-venir` à remplacer par une vraie photo (`<img>` avec un texte alternatif) |
| Parcours | section Qui je suis | `[Parcours à compléter : …]` |
| Événements réalisés (avec l'accord des clients) | section Ils m'ont fait confiance | `[Mariage, commune, nombre de personnes]`… |
| Premières dates et lieux du camion | section Camion | `[à compléter]` |
| Délai de réponse | section Contact | `[Délai de réponse à compléter…]` |
| Mentions légales (SIRET, adresse) | pied de page | entre crochets `[...]` |
| Adresse complète de l'image de partage | balise `og:image` | `img/og-tuvignon.jpg` |

L'hébergeur est déjà indiqué dans les mentions légales (Hostinger International Ltd) :
à changer si le site part ailleurs.

## Textes à faire valider par l'artisan

Ces textes ont été rédigés à partir du brief et des photos ; ils sont à confirmer :

- le titre et le texte d'accueil (« Je cuisine pour vos mariages, vos fêtes de village
  et vos repas d'entreprise… ») ;
- la liste des spécialités et leurs descriptions, dont « Les viandes à la broche » ;
- les tâches proposées aux professionnels ;
- l'offre du camion rôtissoire (poulets rôtis à emporter, venue possible à une fête) ;
- le secteur d'intervention et la liste des communes ;
- les légendes des photos ;
- les mentions légales, dont le paragraphe sur les données personnelles.

## Animations

- **Accueil :** au chargement, le nom reçoit un reflet doré, une fois. La photo se découvre, puis le texte arrive.
- **En arrivant à l'écran :**
  - les plats s'inscrivent sur la carte ;
  - l'affiche du camion se pose, son bandeau se déroule, la cocarde tourne et le titre tombe comme un tampon ;
  - sur la carte, le Rhône se dessine et Tarascon bat trois fois.
- **Au survol :** un reflet passe sur les boutons.

Toutes ces animations sont désactivées pour les visiteurs qui ont demandé moins de
mouvement (réglage du système). Sans JavaScript, rien n'est caché : les éléments
sont directement en place.

## Formulaire de devis

Le site n'a pas de serveur d'envoi : le bouton « Préparer l'e-mail » ouvre la
messagerie du visiteur avec la demande déjà rédigée. L'adresse de destination est dans
l'attribut `data-adresse` du formulaire, et non dans `action` : sur un site en HTTPS,
Chrome traite un formulaire qui vise une adresse `mailto:` comme non sécurisé (alerte
dans la console, note « Bonnes pratiques » de Lighthouse à 77 au lieu de 100).

« Un repas ou un événement » est coché par défaut. Pour ce choix seulement, le
formulaire demande le type d'événement, le nombre de personnes et un budget par
personne facultatif. Pour les autres demandes, ces champs sont désactivés : ils sont
masqués et absents de l'e-mail.

Sans JavaScript, le formulaire ne peut rien préparer : il est masqué et un message
donne le téléphone et l'e-mail à la place.

La demande voyage dans un lien `mailto:`, que certaines messageries tronquent au-delà
d'environ 2 000 caractères. Le message est donc limité à 800 caractères, ce qui laisse
de la marge pour un texte en français. Si le lien dépasse malgré tout la limite, le
site n'ouvre rien et propose d'appeler ou d'écrire directement.

Pour recevoir les demandes sans passer par la messagerie du visiteur, Hostinger peut
exécuter un petit script PHP d'envoi ; il faudra alors une adresse e-mail sur le
domaine et une protection contre les robots.

## Contenu du dossier

- `public/` : ce qui est mis en ligne
  - `index.html` : la page
  - `.htaccess` : réglages du serveur (HTTPS, adresse sans `www`, cache, sécurité)
  - `css/style.css` : la mise en forme
  - `js/main.js` : menu sur téléphone et formulaire
  - `js/vendor/` : polyfill du menu (`popover`) pour les navigateurs d'avant 2024,
    chargé seulement par eux (licence BSD, incluse)
  - `img/` : logo détouré, photos recadrées, icônes, image de partage
  - `fonts/` : polices Young Serif et Archivo (licence SIL Open Font License, incluse)
- `tests/` : vérifications automatiques (à ne pas mettre en ligne)
