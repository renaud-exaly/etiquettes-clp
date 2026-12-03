# Étiquettes CLP – mode d'emploi

## Installer et lancer l'app
L'app est en ligne : **https://renaud-exaly.github.io/etiquettes-clp/**
Ouvrez cette adresse dans Google Chrome et cliquez sur **Installer l'app**, en haut à droite (ou sur l'icône
d'installation à droite de la barre d'adresse). Chrome en fait une vraie application « Étiquettes CLP »,
comme vos autres web apps : sa propre icône, sa propre fenêtre, et elle s'ouvre même sans connexion.
Ensuite, ouvrez-la depuis le Launchpad, Spotlight (Cmd + espace, « étiquettes ») ou le Dock
(clic droit sur l'icône pendant qu'elle est ouverte → Options → Garder dans le Dock).
Elle a besoin de Chrome (ou Edge), pas de Safari : c'est ce qui permet de parler à l'imprimante.

## La bibliothèque de fiches de sécurité
L'app n'a pas besoin d'Odoo : elle garde sa propre bibliothèque de fiches de sécurité (PDF).
- **Tout ajouter d'un coup** : « + Importer un dossier de fiches », puis choisissez le dossier
  « Fiches de sécurité ». Toutes les fiches PDF sont lues en quelques secondes. Le sous-dossier
  « Archives » est ignoré. Vous pouvez aussi glisser le dossier dans la fenêtre de l'app.
- **Ajouter une ou quelques fiches** : « + Ajouter des PDF », ou glissez les PDF dans la fenêtre.
- **Nouvelle version d'une fiche** : importez-la simplement. Si elle porte le même nom qu'une fiche
  de la bibliothèque, elle la remplace, et l'étiquette est à revalider.
- **Retirer une fiche** : « Retirer cette fiche de la bibliothèque », en bas du panneau de droite.
- Le lien « Fiche : … » du panneau de droite ouvre le PDF.

La bibliothèque, vos réglages et vos étiquettes validées sont gardés par Chrome, sur cet ordinateur.
Ils ne partent pas sur Internet. **Faites une sauvegarde de temps en temps** : Réglages → Sauvegarde →
« Télécharger une sauvegarde ». Ce fichier unique contient tout (fiches comprises). « Restaurer une sauvegarde »
remet tout en place, par exemple sur un autre ordinateur ou après avoir vidé les données de Chrome.

## Première utilisation
1. **Imprimante** : quittez l'app Katasymbol, puis cliquez sur « Connecter en USB » et choisissez l'imprimante
   dans la fenêtre de Chrome. La prochaine fois, elle se reconnecte toute seule.
   (À faire une fois pour la version en ligne, même si l'imprimante était déjà connectée à l'ancienne version.)
2. **Contenu** : Réglages → Contenu : remplissez les coordonnées du fournisseur (obligatoires) et vérifiez
   la contenance par défaut (15 ml).

## Imprimer
Cliquez sur une fragrance dans la bibliothèque, vérifiez l'aperçu et le panneau de droite,
puis « Valider et imprimer ». Une fois validée, la fragrance a un bouton « Imprimer » direct dans la liste
(un clic). « Ajouter à la série » permet d'imprimer plusieurs fragrances d'affilée.

## Étiquettes libres (prix pour les marchés…)
En haut de la liste, à gauche, l'onglet « Étiquettes libres » sert à créer vos propres étiquettes,
sans fiche de sécurité : prix pour les marchés, ou tout autre texte.

- « + Nouvelle étiquette vierge » : écrivez le nom de l'article sur la première ligne, le prix sur la deuxième.
  « + Ajouter une ligne » en ajoute d'autres. Pour chaque ligne : taille, police, gras, italique, alignement,
  et les flèches ↑ ↓ pour changer l'ordre. En bas : un cadre et la position du texte.
- Tout est enregistré à chaque modification : l'étiquette reste dans la liste, vous ne la créez qu'une fois.
- « Dupliquer » fait une copie avec la même présentation : changez juste le nom et le prix pour l'article suivant.
- Un texte trop long passe à la ligne, ou est un peu réduit pour tenir sur l'étiquette.
- Le chiffre à droite de chaque étiquette, dans la liste, est son nombre d'exemplaires. « Imprimer toutes »,
  en bas de la liste, imprime toute la liste d'un coup avec ces nombres. Mettez 0 pour sauter une étiquette.
- « Supprimer » retire l'étiquette. Le bouton « Annuler » qui apparaît alors la remet.
- « Ajouter à la série » marche aussi pour ces étiquettes : une série peut mélanger fragrances et prix.
- Les étiquettes libres font partie de la sauvegarde (Réglages → Sauvegarde).

## Mises à jour
Le code de l'app est sur GitHub (dépôt renaud-exaly/etiquettes-clp). Chaque modification envoyée sur GitHub
est mise en ligne automatiquement en une minute environ. L'app la prend à sa prochaine ouverture (ou Cmd + R).
Vos fiches, réglages et étiquettes validées ne sont pas touchés : ils restent dans Chrome, sur cet ordinateur.
Sur un autre ordinateur, ouvrez l'adresse ci-dessus dans Chrome, puis Réglages → Sauvegarde →
« Restaurer une sauvegarde » avec une sauvegarde faite sur ce Mac.

## Premier test : si l'impression n'est pas bien placée
- À l'envers : Réglages → Étiquette → cochez « Retourner l'impression (180°) ».
- Décalée de plus en plus d'une étiquette à l'autre : Réglages → Étiquette → « Espace entre étiquettes » doit être le même que dans l'app Katasymbol (6 mm pour vos rouleaux).
- Trop pâle ou trop foncée : « Densité d'impression » (1 à 5).

## Bluetooth
Le bouton Bluetooth est expérimental : le protocole Bluetooth de l'imprimante n'est pas documenté.
L'USB-C est la connexion fiable.

## Moins de texte, texte plus grand
Réglages → Contenu :
- « Flacons de 125 ml ou moins » (coché par défaut) : applique la dérogation CLP de l'annexe I, 1.5.2.
  Les mentions d'irritation de la peau et des yeux (H315, H319), d'inflammabilité (H225, H226, H228)
  et de toxicité aquatique (H400, H410, H411) sont omises, avec leurs conseils de prudence.
  Les pictogrammes restent.
- « Nombre maximum de conseils de prudence » (6 par défaut) : l'app garde les plus utiles au consommateur.
  Dans le panneau de droite, cochez ou décochez pour changer ce choix.
- « Quand la place manque, réduire l'étiquette au strict nécessaire » (coché par défaut) : si le texte
  est plus petit que la « Taille de texte visée » (1,6 mm par défaut), l'app réduit dans cet ordre,
  et s'arrête dès que la taille visée est atteinte :
  1. mise en page plus serrée (marges et interlignes réduits, adresse du fournisseur sur une ligne) ;
  2. noms usuels des substances quand la fiche les donne entre parenthèses
     (par exemple « iso e super » au lieu du nom chimique complet) ;
  3. « Contient » limité aux 4 premières substances de la liste : mettez les plus importantes en premier
     dans le panneau de droite ;
  4. moins de conseils de prudence, jusqu'au « Minimum de conseils de prudence » (4 par défaut).
  Ce qui a été retiré est indiqué au-dessus de l'aperçu.
  La taille affichée (« Texte 1,60 mm ») est la taille de la police. Les minuscules en font à peu près
  la moitié, soit environ 0,8 mm pour 1,6 mm. Le règlement CLP révisé (2024/2865) demande des minuscules
  d'au moins 1,2 mm pour les emballages de 0,5 l ou moins. Il faudrait une police d'environ 2,3 mm,
  ce qui ne tient pas sur 40×30 mm avec toutes les mentions obligatoires.

## Points d'attention CLP
- L'imprimante n'imprime qu'en noir : le cadre des pictogrammes doit normalement être rouge
  (étiquettes pré-imprimées avec losanges rouges, par exemple).
- Sur 40×30 mm, le texte devient très petit quand une fiche a beaucoup de mentions : l'app le signale.
- L'étiquette reprend la fiche de sécurité de la bibliothèque : si la fiche est celle d'une
  bougie à 10 %, elle ne convient pas pour un flacon de parfum pur (l'app le signale aussi).
