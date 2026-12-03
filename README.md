# Étiquettes CLP – Bougies des Dunes

Imprime des étiquettes CLP de 40×30 mm sur une imprimante Katasymbol T50M Pro (USB), à partir des fiches de sécurité (PDF) des fragrances.

En ligne : https://renaud-exaly.github.io/etiquettes-clp/ (Google Chrome ou Microsoft Edge).

- `app/` : l'application (HTML + JavaScript), publiée en ligne par GitHub Pages. Elle fonctionne dans Google Chrome ou Microsoft Edge (WebHID pour l'imprimante USB).
- Les fiches de sécurité, les réglages et les étiquettes validées restent dans le navigateur (IndexedDB) de l'ordinateur qui les utilise : rien n'est envoyé sur Internet.
- `installation/installer.sh` : crée l'icône « Étiquettes CLP » dans le dossier Applications du Mac, qui ouvre la version en ligne dans sa propre fenêtre Chrome. Avec `--hors-ligne`, l'app embarque `server.py` (petit serveur local) et fonctionne sans GitHub.
- `Mode d'emploi.md` : guide d'utilisation.
