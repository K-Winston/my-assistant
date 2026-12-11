// Parcours de la page : menu, formulaire, clavier, mouvement réduit, sans JavaScript, petits écrans,
// avec un contrôle d'accessibilité axe-core sur téléphone, sur ordinateur et sur le formulaire en erreur.
const fs = require("fs");
const { devices } = require("playwright");

const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const debordeEnLargeur = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
const affiche = (locator) => locator.evaluate((e) => getComputedStyle(e).display !== "none");

async function axe(p, etiquette, verifier) {
  // Un texte en plein fondu d'apparition n'est pas encore à son contraste final : on attend la fin.
  await p.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
  await p.addScriptTag({ content: AXE });
  const violations = await p.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] });
    return r.violations.map((v) => `${v.id} : ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`);
  });
  verifier(`axe ${etiquette} : aucune violation`, violations.length === 0, violations.join(" | "));
}

module.exports = async function parcours(navigateur, SITE, verifier) {
  // ---------- Téléphone ----------
  const ctx = await navigateur.newContext({ ...devices["iPhone 13"] });
  const p = await ctx.newPage();
  const messages = [];
  p.on("console", (m) => messages.push(`${m.type()} : ${m.text()}`));
  p.on("pageerror", (e) => messages.push(`erreur : ${e.message}`));
  await p.goto(SITE, { waitUntil: "networkidle" });
  await axe(p, "téléphone", verifier);
  const cible = (await p.locator("#form-devis").getAttribute("action")) ?? "";
  verifier("formulaire : pas de cible mailto: dans action (en HTTPS, Chrome le traite comme un formulaire non sécurisé)",
    !/^\s*mailto:/i.test(cible), `action="${cible}"`);

  // Ordre validé avec Florian : l'événementiel d'abord, les professionnels après le camion.
  const ordre = await p.locator("main > section").evaluateAll((ss) => ss.map((s) => s.id));
  const attendu = ["haut", "specialites", "qui", "references", "camion", "professionnels", "secteur", "contact"];
  verifier("sections dans l’ordre validé", JSON.stringify(ordre) === JSON.stringify(attendu), ordre.join(","));
  const titre = (await p.locator("#titre-principal").innerText()).replace(/\s+/g, " ");
  verifier("accueil : le titre nomme Florian Tuvignon, boucher traiteur", /Florian Tuvignon/.test(titre) && /boucher traiteur/i.test(titre), titre);
  const photoAccueil = p.locator(".accueil img.accueil-photo");
  verifier("accueil : la photo de la choucroute géante, chargée en priorité",
    (await photoAccueil.count()) === 1 && /choucroute/.test(await photoAccueil.getAttribute("src")) && (await photoAccueil.getAttribute("fetchpriority")) === "high"
      && (await photoAccueil.evaluate((i) => i.complete && i.naturalWidth > 0)));
  const liensMenu = await p.locator("#site-menu a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  verifier("menu : spécialités, camion, professionnels, contact", liensMenu.join(",") === "#specialites,#camion,#professionnels,#contact", liensMenu.join(","));
  const prix = await p.locator("#specialites .prix").count();
  verifier("spécialités : chaque plat a une ligne de prix « à partir de »", prix >= 3, `prix=${prix}`);
  verifier("qui je suis : un cadre réservé au portrait, sans fausse photo",
    (await p.locator("#qui .photo-a-venir").count()) === 1 && (await p.locator("#qui img").count()) === 0);
  verifier("événement coché par défaut", await p.locator('input[value="evenement"]').isChecked());

  const menu = p.locator("#site-menu");
  const boutonMenu = p.getByRole("button", { name: "Menu" });
  const ouvert = () => menu.evaluate((m) => m.matches(":popover-open"));
  verifier("téléphone : en-tête replié", !(await p.locator(".site-header").evaluate((h) => h.classList.contains("is-wide"))));
  await boutonMenu.click();
  verifier("téléphone : le menu s’ouvre", await ouvert());
  verifier("téléphone : le bouton Menu indique le menu ouvert", (await boutonMenu.evaluate((b) => b.ariaExpanded ?? b.getAttribute("aria-expanded"))) !== "false");
  const boiteMenu = await menu.boundingBox();
  const boiteBouton = await boutonMenu.boundingBox();
  verifier("téléphone : le menu s’ouvre sous le bouton", boiteMenu && boiteBouton && boiteMenu.y >= boiteBouton.y + boiteBouton.height - 1,
    `menu y=${boiteMenu?.y}, bas du bouton=${boiteBouton && boiteBouton.y + boiteBouton.height}`);
  await menu.getByRole("link", { name: "Contact" }).click();
  await p.waitForTimeout(900);
  verifier("téléphone : un lien du menu referme le menu", !(await ouvert()));
  verifier("téléphone : le lien mène à #contact", p.url().endsWith("#contact"));
  const titreContact = await p.locator("#contact-titre").boundingBox();
  verifier("téléphone : le titre Contact n’est pas caché sous l’en-tête", titreContact && titreContact.y >= 60, `y=${titreContact?.y}`);

  await boutonMenu.click();
  await p.keyboard.press("Escape");
  verifier("téléphone : Échap referme le menu", !(await ouvert()));

  await p.locator('input[value="mission"]').check();
  await p.locator('#specialites a[data-sujet="evenement"]').click();
  await p.waitForTimeout(600);
  verifier("lien « Demander un devis pour votre événement » : « Un repas ou un événement » coché", await p.locator('input[value="evenement"]').isChecked());

  // ---------- Formulaire : erreurs ----------
  await p.goto(SITE + "?rechargement=1#contact", { waitUntil: "networkidle" });
  const boutonEnvoi = p.getByRole("button", { name: "Préparer l’e-mail" });
  await boutonEnvoi.click();
  await p.waitForTimeout(300);
  const focus = await p.evaluate(() => document.activeElement && (document.activeElement.name || document.activeElement.id));
  verifier("envoi vide : focus sur le premier champ en erreur", focus === "nom", `focus=${focus}`);
  const erreursVisibles = await p.locator(".erreur").evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== "none").map((e) => e.id));
  verifier("envoi vide : erreurs affichées sur le nom et le message",
    erreursVisibles.length === 2 && ["nom-erreur", "message-erreur"].every((id) => erreursVisibles.includes(id)), erreursVisibles.join(","));
  const ariaNom = await p.locator("#nom").getAttribute("aria-invalid");
  const decritNom = await p.locator("#nom").getAttribute("aria-describedby");
  verifier("envoi vide : #nom en aria-invalid et relié à son message", ariaNom === "true" && (decritNom || "").includes("nom-erreur"),
    `aria-invalid=${ariaNom}, aria-describedby=${decritNom}`);
  await axe(p, "formulaire en erreur", verifier);

  await p.locator('a[data-sujet="mission"]').click();
  await p.waitForTimeout(700);
  const ariaRadios = await p.locator('input[name="sujet"]').evaluateAll((rs) => rs.map((r) => r.getAttribute("aria-invalid")));
  verifier("lien « Proposer une mission » après une erreur : choix coché, pas d’erreur sur le type",
    (await p.locator('input[value="mission"]').isChecked()) && ariaRadios.every((a) => a === "false") && !(await affiche(p.locator("#sujet-erreur"))),
    `aria-invalid=${ariaRadios.join(",")}`);
  verifier("mission cochée : les champs propres aux événements sont masqués", !(await p.locator("#type-evenement").isVisible()) && !(await p.locator("#budget").isVisible()));
  await p.locator('input[value="evenement"]').check();
  verifier("événement coché : type d’événement et budget proposés", (await p.locator("#type-evenement").isVisible()) && (await p.locator("#budget").isVisible()));
  await p.locator("#budget").fill("trente");
  await p.locator("#lieu").focus();
  verifier("budget en lettres : erreur affichée", await affiche(p.locator("#budget-erreur")));
  await p.locator("#budget").fill("");

  await p.locator("#nom").fill("Marie Exemple");
  verifier("saisie du nom : erreur effacée", !(await affiche(p.locator("#nom-erreur"))) && (await p.locator("#nom").getAttribute("aria-invalid")) === "false");

  await p.locator("#personnes").fill("une centaine");
  await p.locator("#lieu").focus();
  verifier("nombre de personnes en lettres : erreur affichée", await affiche(p.locator("#personnes-erreur")));
  await p.locator("#personnes").fill("120");

  const min = await p.locator("#date").getAttribute("min");
  verifier("date : une date minimale est fixée", /^\d{4}-\d{2}-\d{2}$/.test(min || ""), `min=${min}`);

  // ---------- Formulaire : envoi ----------
  await p.locator('input[value="mission"]').check();
  await p.locator("#telephone").fill("06 11 22 33 44");
  await p.locator("#date").fill("2027-03-14");
  await p.locator("#lieu").fill("Beaucaire");
  await p.locator("#message").fill("Bonjour, je cherche un renfort pour les fêtes.\nDu 20 au 31 décembre.");
  const cdp = await ctx.newCDPSession(p);
  await cdp.send("Page.enable");
  let mailto = null;
  cdp.on("Page.frameRequestedNavigation", (e) => { if (e.url.startsWith("mailto:")) mailto = e.url; });
  await boutonEnvoi.click();
  await p.waitForTimeout(800);
  verifier("envoi : la messagerie s’ouvre (lien mailto)", !!mailto);
  if (mailto) {
    const u = new URL(mailto);
    const corps = u.searchParams.get("body");
    verifier("mailto : destinataire", u.pathname === "contact@tuvignon.example", u.pathname);
    verifier("mailto : objet", u.searchParams.get("subject") === "Demande de devis : Mission de boucher", u.searchParams.get("subject"));
    verifier("mailto : date en toutes lettres", corps.includes("Date souhaitée : dimanche 14 mars 2027"));
    verifier("mailto : retours à la ligne du message conservés", corps.includes("les fêtes.\r\nDu 20") || corps.includes("les fêtes.\nDu 20"));
  }
  const statut = await p.locator("#form-statut").innerText();
  verifier("envoi : message de confirmation affiché", statut.startsWith("Votre messagerie s’ouvre"), statut.slice(0, 60));
  verifier("téléphone : aucun message dans la console", messages.length === 0, messages.join(" | "));
  await ctx.close();

  // ---------- Ordinateur ----------
  const d = await navigateur.newContext({ viewport: { width: 1280, height: 800 } });
  const dp = await d.newPage();
  await dp.goto(SITE, { waitUntil: "networkidle" });
  await axe(dp, "ordinateur", verifier);
  const enLigne = () => dp.locator(".site-header").evaluate((h) => h.classList.contains("is-wide"));
  verifier("ordinateur : liens en ligne dans l’en-tête", await enLigne());
  verifier("ordinateur : bouton Menu masqué", !(await dp.getByRole("button", { name: "Menu" }).isVisible()));
  const animations = await dp.locator("#titre-principal").evaluate((el) => el.getAnimations().map((a) => a.animationName));
  verifier("ordinateur : reflet doré animé (mouvement autorisé)", animations.includes("reflet"), animations.join(","));
  // Animations à l'entrée dans l'écran : rien ne bouge avant, tout est en place après.
  const etat = (sel) => dp.locator(sel).evaluate((e) => ({ vu: e.classList.contains("vu"), opacite: getComputedStyle(e).opacity }));
  verifier("ordinateur : animations actives (classe anime)", await dp.evaluate(() => document.documentElement.classList.contains("anime")));
  const avantAffiche = await etat(".affiche");
  await dp.locator("#camion").evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
  await dp.waitForTimeout(2200);
  const apresAffiche = await etat(".affiche");
  const cocarde = await dp.locator(".cocarde").evaluate((e) => e.getAnimations().map((a) => a.animationName));
  verifier("affiche du camion : cachée avant d’être vue, posée quand on y arrive, cocarde animée",
    !avantAffiche.vu && Number(avantAffiche.opacite) < 1 && apresAffiche.vu && apresAffiche.opacite === "1" && cocarde.includes("cocarde"),
    `avant=${JSON.stringify(avantAffiche)} après=${JSON.stringify(apresAffiche)} cocarde=${cocarde}`);
  await dp.locator("#secteur").evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
  await dp.waitForTimeout(300);
  const fleuve = await dp.locator(".carte-fleuve").evaluate((e) => e.getAnimations().map((a) => a.animationName));
  verifier("carte : le Rhône se dessine quand la carte arrive à l’écran", fleuve.includes("tracer"), fleuve.join(","));
  await dp.evaluate(() => scrollTo(0, 0));
  await dp.waitForTimeout(200);

  await dp.keyboard.press("Tab");
  const premierFocus = await dp.evaluate(() => document.activeElement.textContent.trim());
  const boiteEvitement = await dp.locator(".lien-evitement").boundingBox();
  verifier("clavier : le premier Tab montre le lien d’évitement", premierFocus === "Aller au contenu" && boiteEvitement.y >= 0, `focus="${premierFocus}", y=${boiteEvitement?.y}`);
  await dp.keyboard.press("Enter");
  const apresEvitement = await dp.evaluate(() => document.activeElement.id);
  verifier("clavier : Entrée sur le lien d’évitement place le focus sur le titre", apresEvitement === "titre-principal", apresEvitement);
  await dp.setViewportSize({ width: 560, height: 800 });
  await dp.waitForTimeout(300);
  verifier("fenêtre rétrécie : menu replié", !(await enLigne()));
  await dp.setViewportSize({ width: 1280, height: 800 });
  await dp.waitForTimeout(300);
  verifier("fenêtre élargie : liens en ligne", await enLigne());
  await d.close();

  // ---------- Mouvement réduit ----------
  const rm = await navigateur.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const rp = await rm.newPage();
  await rp.goto(SITE, { waitUntil: "networkidle" });
  const nbAnimations = await rp.locator("#titre-principal").evaluate((el) => el.getAnimations().length);
  verifier("mouvement réduit : pas de reflet animé", nbAnimations === 0, `animations=${nbAnimations}`);
  const toutes = await rp.evaluate(() => document.getAnimations().length);
  const afficheVisible = await rp.locator(".affiche").evaluate((e) => getComputedStyle(e).opacity);
  verifier("mouvement réduit : aucune animation dans la page, l’affiche visible sans défiler", toutes === 0 && afficheVisible === "1", `animations=${toutes}, opacité=${afficheVisible}`);
  await rm.close();

  // ---------- Sans JavaScript ----------
  const nj = await navigateur.newContext({ ...devices["iPhone 13"], javaScriptEnabled: false });
  const np = await nj.newPage();
  await np.goto(SITE, { waitUntil: "networkidle" });
  await np.getByRole("button", { name: "Menu" }).click();
  verifier("sans JavaScript : le menu s’ouvre quand même", await np.locator("#site-menu").evaluate((m) => m.matches(":popover-open")));
  verifier("sans JavaScript : pas de défilement horizontal", !(await debordeEnLargeur(np)));
  verifier("sans JavaScript : l’affiche et la carte des plats restent visibles",
    (await np.locator(".affiche").evaluate((e) => getComputedStyle(e).opacity)) === "1" && (await np.locator(".plat").first().evaluate((e) => getComputedStyle(e).opacity)) === "1");
  verifier("sans JavaScript : le formulaire, qui ne peut rien envoyer, est masqué", !(await affiche(np.locator("#form-devis"))));
  const repli = np.locator(".devis-sans-js");
  verifier("sans JavaScript : un message donne le téléphone et l’e-mail à la place",
    (await repli.count()) === 1 && (await repli.isVisible())
      && (await repli.locator('a[href^="tel:"]').count()) === 1 && (await repli.locator('a[href^="mailto:"]').count()) === 1);
  await nj.close();

  // ---------- Petit téléphone (320 px) ----------
  const sm = await navigateur.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  const sp = await sm.newPage();
  await sp.goto(SITE, { waitUntil: "networkidle" });
  verifier("320 px : pas de défilement horizontal", !(await debordeEnLargeur(sp)));
  await sm.close();
};
