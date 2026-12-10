// Petit serveur de fichiers statiques pour les tests (127.0.0.1, port libre).
const http = require("http");
const fs = require("fs");
const path = require("path");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};

function demarrerServeur(racine) {
  return new Promise((pret) => {
    const serveur = http.createServer((req, res) => {
      const chemin = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
      let fichier = path.join(racine, chemin);
      if (fichier !== racine && !fichier.startsWith(racine + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      if (chemin.endsWith("/")) fichier = path.join(fichier, "index.html");
      fs.readFile(fichier, (erreur, contenu) => {
        if (erreur) {
          res.writeHead(404).end();
          return;
        }
        res.writeHead(200, { "Content-Type": TYPES[path.extname(fichier)] || "application/octet-stream" });
        res.end(contenu);
      });
    });
    serveur.listen(0, "127.0.0.1", () => pret(serveur));
  });
}

module.exports = { demarrerServeur };
