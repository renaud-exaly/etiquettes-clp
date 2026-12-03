# Étiquettes CLP – Bougies des Dunes

Imprime des étiquettes CLP de 40×30 mm sur une imprimante Katasymbol T50M Pro (USB), à partir des fiches de sécurité (PDF) des fragrances.

- `app/` : l'application (HTML + JavaScript), publiée en ligne par GitHub Pages. Elle fonctionne dans Google Chrome ou Microsoft Edge (WebHID pour l'imprimante USB).
- Les fiches de sécurité, les réglages et les étiquettes validées restent dans le navigateur (IndexedDB) de l'ordinateur qui les utilise : rien n'est envoyé sur Internet.
- `server.py` et `installation/` : version « app du Mac » (petit serveur local et lanceur pour le dossier Applications).
- `Mode d'emploi.md` : guide d'utilisation.
