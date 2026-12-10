# Site Tuvignon

Site d'une page pour Tuvignon, boucher artisan à Tarascon : renfort en boucherie,
traiteur et événements, camion rôtissoire (bientôt).

Le site tient en fichiers statiques (HTML, CSS, un peu de JavaScript), sans outil à
installer. Il peut être mis en ligne tel quel chez n'importe quel hébergeur de sites
statiques.

## Voir le site sur son ordinateur

```sh
cd site-tuvignon
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000 dans le navigateur.

Pour la mise en ligne, seuls comptent `index.html` et les dossiers `css`, `js`, `img` et
`fonts` : le dossier `tests` et ce fichier ne servent qu'au développement.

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

Les principaux endroits sont signalés par un commentaire `À FAIRE` dans `index.html`.
Pour le téléphone et l'e-mail, le plus sûr est un rechercher-remplacer sur tout le
fichier : chaque valeur provisoire apparaît plusieurs fois.

| Quoi | Où | Valeur provisoire à remplacer |
|------|----|-------------------|
| Numéro de téléphone (texte et liens `tel:`) | en-tête, accueil, contact, messages du formulaire, fiche JSON-LD | `06&nbsp;XX&nbsp;XX&nbsp;XX&nbsp;XX` (garder les `&nbsp;` entre les paires de chiffres) et `+33XXXXXXXXX` |
| Adresse e-mail | attribut `action` du formulaire, lien e-mail, messages du formulaire, fiche JSON-LD | `contact@tuvignon.example` |
| Mentions légales (nom, SIRET, adresse, hébergeur) | pied de page | entre crochets `[...]` |
| Adresse complète de l'image de partage | balise `og:image` | `img/og-tuvignon.jpg` |

## Textes à faire valider par l'artisan

Ces textes ont été rédigés à partir du brief et des photos ; ils sont à confirmer :

- les listes de tâches et de plats (par exemple « Viandes rôties à la broche »,
  « Découpe et service devant vos invités ») ;
- l'offre du camion rôtissoire (poulets rôtis et accompagnements) ;
- le secteur d'intervention et la liste des communes ;
- les légendes des photos.

## Formulaire de devis

Le site n'a pas de serveur : le bouton « Préparer l'e-mail » ouvre la messagerie du
visiteur avec la demande déjà rédigée. Pour recevoir les demandes sans passer par la
messagerie du visiteur, il faudra brancher un service de formulaire (celui de
l'hébergeur, ou un service comme Formspree).

La demande voyage dans un lien `mailto:`, que certaines messageries tronquent au-delà
d'environ 2 000 caractères. Le message est donc limité à 800 caractères, ce qui laisse
de la marge pour un texte en français. Si le lien dépasse malgré tout la limite, le
site n'ouvre rien et propose d'appeler ou d'écrire directement.

## Contenu du dossier

- `index.html` : la page
- `css/style.css` : la mise en forme
- `js/main.js` : menu sur téléphone et formulaire
- `js/vendor/` : polyfill du menu (`popover`) pour les navigateurs d'avant 2024, chargé
  seulement par eux (licence BSD, incluse)
- `img/` : logo détouré, photos recadrées, icônes, image de partage
- `fonts/` : polices Young Serif et Archivo (licence SIL Open Font License, incluse)
- `tests/` : vérifications automatiques (à ne pas mettre en ligne)
