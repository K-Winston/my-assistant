// Vérifie le site : HTML valide, parcours de la page dans Chromium, corrections de la relecture.
// Usage, depuis ce dossier : npm install, npx playwright install chromium, puis npm test.
const path = require("path");
const { chromium } = require("playwright");
const { HtmlValidate } = require("html-validate");
const { demarrerServeur } = require("./serveur");
const parcours = require("./parcours");
const relecture = require("./relecture");

(async () => {
  const racine = path.resolve(__dirname, "..", "public");
  const resultats = [];
  const verifier = (nom, ok, detail = "") => resultats.push({ nom, ok, detail });

  const validateur = new HtmlValidate({ extends: ["html-validate:recommended"] });
  const rapport = await validateur.validateFile(path.join(racine, "index.html"));
  const problemes = rapport.results.flatMap((r) => r.messages.map((m) => `ligne ${m.line} : ${m.ruleId}, ${m.message}`));
  verifier("index.html valide (html-validate)", rapport.valid, problemes.join(" | "));

  const serveur = await demarrerServeur(racine);
  const site = `http://127.0.0.1:${serveur.address().port}/`;
  const navigateur = await chromium.launch();
  try {
    await parcours(navigateur, site, verifier);
    await relecture(navigateur, site, verifier);
  } finally {
    await navigateur.close();
    serveur.close();
  }

  for (const r of resultats) console.log(`${r.ok ? "OK   " : "ÉCHEC"} ${r.nom}${r.detail ? ` (${r.detail})` : ""}`);
  const echecs = resultats.filter((r) => !r.ok).length;
  console.log(`\n${resultats.length - echecs} OK, ${echecs} échec(s)`);
  process.exitCode = echecs ? 1 : 0;
})().catch((erreur) => {
  console.error(erreur);
  process.exitCode = 1;
});
