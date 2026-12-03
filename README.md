# Étiquettes CLP – Bougies des Dunes

Imprime des étiquettes CLP de 40×30 mm sur une imprimante Katasymbol T50M Pro (USB), à partir des fiches de sécurité (PDF) des fragrances.
Onglet « Étiquettes libres » : étiquettes créées à partir d'un modèle vierge (prix pour les marchés), enregistrées et imprimées toutes d'un coup (`app/js/libre.js`).

En ligne : https://renaud-exaly.github.io/etiquettes-clp/ (Google Chrome ou Microsoft Edge). Installable comme application depuis Chrome (bouton « Installer l'app »).

- `app/` : l'application (HTML + JavaScript), publiée en ligne par GitHub Pages. Elle fonctionne dans Google Chrome ou Microsoft Edge (WebHID pour l'imprimante USB).
- Les fiches de sécurité, les réglages, les étiquettes validées et les étiquettes libres restent dans le navigateur (IndexedDB) de l'ordinateur qui les utilise : rien n'est envoyé sur Internet.
- `installation/installer.sh --hors-ligne` : version sans GitHub pour le Mac (app dans Applications avec `server.py`, petit serveur local).
- `Mode d'emploi.md` : guide d'utilisation.
