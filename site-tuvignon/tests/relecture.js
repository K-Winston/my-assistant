// Tests issus de la relecture du code : chaque test décrit la panne qu'il attrape.
const { devices } = require("playwright");

const images = (p, n = 4) => p.evaluate((n) => new Promise((fin) => {
  const pas = (k) => (k ? requestAnimationFrame(() => pas(k - 1)) : fin());
  pas(n);
}), n);

const etatEnTete = (p) => p.evaluate(() => {
  const h = document.querySelector(".site-header");
  const i = h.querySelector(".header-inner");
  const a = document.activeElement;
  return {
    enLigne: h.classList.contains("is-wide"),
    deborde: i.scrollWidth > i.clientWidth,
    ouvert: document.getElementById("site-menu").matches(":popover-open"),
    focus: a ? a.getAttribute("href") || a.className || a.tagName : null,
  };
});

// Erreurs de la page, y compris celles signalées seulement à window (boucle ResizeObserver).
async function suivreErreurs(p) {
  const erreurs = [];
  p.on("pageerror", (e) => erreurs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") erreurs.push(m.text()); });
  await p.addInitScript(() => addEventListener("error", (e) => console.error(`window.onerror : ${e.message}`)));
  return erreurs;
}

async function capterMailto(ctx, p) {
  const cdp = await ctx.newCDPSession(p);
  await cdp.send("Page.enable");
  const liens = [];
  cdp.on("Page.frameRequestedNavigation", (e) => { if (e.url.startsWith("mailto:")) liens.push(e.url); });
  return liens;
}

// Valeurs longues mais plausibles : nom composé, numéro international, commune à rallonge.
async function remplir(p, message) {
  await p.locator('input[value="evenement"]').check();
  await p.locator("#nom").fill("Marie-Hélène de Saint-Étienne-Ollivier");
  await p.locator("#telephone").fill("+33 6 11 22 33 44");
  await p.locator("#date").fill("2027-06-12");
  await p.locator("#personnes").fill("120");
  await p.locator("#lieu").fill("Saintes-Maries-de-la-Mer");
  await p.locator("#type-evenement").selectOption("Mariage");
  await p.locator("#budget").fill("35");
  await p.locator("#message").fill(message);
}

module.exports = async function relecture(navigateur, SITE, verifier) {
  // ---------- Polyfill popover : servi par le site, et repli s'il ne se charge pas ----------
  {
    // Panne : le polyfill vient d'un CDN externe, ce que la notice « aucune donnée » exclut.
    const ctx = await navigateur.newContext({ ...devices["iPhone 13"] });
    await ctx.addInitScript(() => { delete HTMLElement.prototype.popover; });
    const p = await ctx.newPage();
    const requetes = [];
    p.on("response", (r) => { if (/popover/.test(r.url())) requetes.push(`${r.url()} ${r.status()}`); });
    p.on("requestfailed", (r) => { if (/popover/.test(r.url())) requetes.push(`${r.url()} échec`); });
    const erreurs = await suivreErreurs(p);
    await p.goto(SITE, { waitUntil: "networkidle" });
    const applique = await p.evaluate(() => "popover" in HTMLElement.prototype);
    const local = requetes.length === 1 && requetes[0] === `${SITE}js/vendor/popover-polyfill.min.js 200`;
    verifier("navigateur sans popover : polyfill servi par le site et appliqué", local && applique && erreurs.length === 0,
      `${requetes.join(" | ") || "aucune requête"} ; appliqué=${applique} ; erreurs=${erreurs.join(" | ") || "aucune"}`);
    await ctx.close();
  }
  {
    // Panne : si le polyfill ne se charge pas, le menu replié ne s'ouvre jamais.
    const ctx = await navigateur.newContext({ ...devices["iPhone 13"] });
    await ctx.addInitScript(() => { delete HTMLElement.prototype.popover; });
    await ctx.route(/popover(-polyfill)?\.min\.js/, (r) => r.abort());
    const p = await ctx.newPage();
    await p.goto(SITE, { waitUntil: "load" });
    await p.waitForTimeout(500);
    const liens = await p.locator("#site-menu a").evaluateAll((as) => as.map((a) => {
      const r = a.getBoundingClientRect();
      return r.width > 0 && r.left >= 0 && r.right <= innerWidth;
    }));
    const bouton = await p.getByRole("button", { name: "Menu" }).isVisible();
    const etat = await etatEnTete(p);
    const page = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    verifier("polyfill introuvable : les 4 liens restent visibles, sans bouton Menu ni débordement",
      liens.length === 4 && liens.every(Boolean) && !bouton && !etat.deborde && !page,
      `liens visibles=${liens.join(",")} ; bouton=${bouton} ; en-tête déborde=${etat.deborde} ; page déborde=${page}`);
    await ctx.close();
  }

  // ---------- Largeur de la marque qui change après coup (police chargée tard) ----------
  {
    // Panne : seule la taille de l'en-tête est observée ; une marque qui s'élargit laisse les liens déborder.
    const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage();
    const erreurs = await suivreErreurs(p);
    await p.goto(SITE, { waitUntil: "networkidle" });
    const avant = await etatEnTete(p);
    const largeurNav = await p.locator(".site-nav").evaluate((n) => n.getBoundingClientRect().width);
    await p.addStyleTag({ content: ".marque span { letter-spacing: 3.5em; }" });
    await images(p);
    const apres = await etatEnTete(p);
    // Condition du test : avec la marque élargie, la rangée en ligne ne tiendrait plus.
    const { requis, dispo } = await p.evaluate((largeurNav) => {
      const i = document.querySelector(".header-inner");
      const gap = parseFloat(getComputedStyle(i).columnGap) || 0;
      const l = (s) => document.querySelector(s).getBoundingClientRect().width;
      return { requis: l(".marque") + largeurNav + l(".appel") + 2 * gap, dispo: i.clientWidth };
    }, largeurNav);
    verifier("marque élargie après coup : le menu se replie, rien ne déborde", requis > dispo && avant.enLigne && !apres.enLigne && !apres.deborde,
      `en ligne : ${requis.toFixed(0)} px pour ${dispo} px ; avant en ligne=${avant.enLigne} ; après en ligne=${apres.enLigne}, déborde=${apres.deborde}`);
    verifier("marque élargie après coup : aucune erreur (ni boucle ResizeObserver)", erreurs.length === 0, erreurs.join(" | "));
    await ctx.close();
  }

  // ---------- Focus conservé quand l'en-tête se remet en page ----------
  {
    const ctx = await navigateur.newContext({ viewport: { width: 390, height: 800 } });
    const p = await ctx.newPage();
    const erreurs = await suivreErreurs(p);
    await p.goto(SITE, { waitUntil: "networkidle" });
    const boutonMenu = p.getByRole("button", { name: "Menu" });
    const secteur = p.locator('#site-menu a[href="#camion"]');
    const largeur = async (l) => { await p.setViewportSize({ width: l, height: 800 }); await images(p); };

    // Garde-fou : menu ouvert, focus sur un lien, la fenêtre s'élargit assez pour les liens en ligne.
    await boutonMenu.click();
    await secteur.focus();
    await largeur(1280);
    const e1 = await etatEnTete(p);
    verifier("menu ouvert puis fenêtre élargie : le focus reste sur « Camion »", e1.enLigne && e1.focus === "#camion", JSON.stringify(e1));

    // Garde-fou : menu ouvert, la fenêtre s'élargit sans assez de place : le menu se rouvre, le focus reste.
    await largeur(390);
    await boutonMenu.click();
    await secteur.focus();
    await largeur(600);
    const e2 = await etatEnTete(p);
    verifier("menu ouvert, fenêtre un peu plus large : menu rouvert, focus sur « Camion »", !e2.enLigne && e2.ouvert && e2.focus === "#camion", JSON.stringify(e2));

    // Panne : focus sur le bouton Menu ; la fenêtre s'élargit, le bouton disparaît et le focus est perdu.
    await p.keyboard.press("Escape");
    await largeur(390);
    await boutonMenu.focus();
    await largeur(1280);
    const e3 = await etatEnTete(p);
    verifier("focus sur « Menu » puis fenêtre élargie : focus sur le premier lien", e3.enLigne && e3.focus === "#specialites", JSON.stringify(e3));

    // Panne : focus sur un lien en ligne ; la fenêtre rétrécit (zoom), le lien est caché et le focus perdu.
    await secteur.focus();
    await largeur(390);
    const e4 = await etatEnTete(p);
    verifier("focus sur un lien en ligne puis fenêtre rétrécie : focus sur « Menu »", !e4.enLigne && /menu-button/.test(e4.focus || ""), JSON.stringify(e4));
    verifier("changements de largeur : aucune erreur (ni boucle ResizeObserver)", erreurs.length === 0, erreurs.join(" | "));
    await ctx.close();
  }

  // ---------- Date minimale recalculée ----------
  {
    // Panne : la date minimale est calculée une seule fois ; après minuit, la veille reste acceptée.
    const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: "Europe/Paris" });
    const p = await ctx.newPage();
    await p.clock.install({ time: new Date("2026-12-10T23:59:00+01:00") });
    await p.goto(SITE + "#contact", { waitUntil: "networkidle" });
    const min0 = await p.locator("#date").getAttribute("min");
    await p.clock.fastForward("02:00");
    await p.locator("#date").focus();
    const min1 = await p.locator("#date").getAttribute("min");
    verifier("après minuit, focus sur la date : la date minimale passe au nouveau jour", min0 === "2026-12-10" && min1 === "2026-12-11", `avant=${min0}, après=${min1}`);
    await p.locator("#nom").focus();
    await p.clock.fastForward("24:00:00");
    await p.getByRole("button", { name: "Préparer l’e-mail" }).click();
    const min2 = await p.locator("#date").getAttribute("min");
    verifier("un jour plus tard, clic sur « Préparer l’e-mail » : date minimale à jour", min2 === "2026-12-12", `min=${min2}`);
    await ctx.close();
  }

  // ---------- Longueur du lien mailto ----------
  {
    const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage();
    await p.goto(SITE + "#contact", { waitUntil: "networkidle" });
    const liens = await capterMailto(ctx, p);
    const max = await p.locator("#message").evaluate((t) => t.maxLength);
    const envoyer = async () => { await p.getByRole("button", { name: "Préparer l’e-mail" }).click(); await p.waitForTimeout(600); };

    // Garde-fou : un message français réaliste de longueur maximale (accents, apostrophes
    // typographiques des claviers de téléphone) doit toujours ouvrir la messagerie.
    const phrase = "Bonjour, j’aimerais un devis pour le mariage de ma fille : environ 120 personnes, choucroute ou cochon à la broche, service à l’assiette et découpe devant les invités.\n";
    let texte = "";
    while (texte.length < max) texte += phrase;
    await remplir(p, texte.slice(0, max));
    await envoyer();
    verifier("message réaliste de longueur maximale : la messagerie s’ouvre", liens.length === 1, `maxlength=${max} ; lien de ${liens[0]?.length ?? "—"} caractères`);

    // Panne : un lien mailto trop long est tronqué ou refusé par certaines messageries, sans prévenir.
    liens.length = 0;
    await p.locator("#message").fill("🥩".repeat(Math.floor(max / 2)));
    await envoyer();
    const statut = (await p.locator("#form-statut").innerText()).trim();
    const focus = await p.evaluate(() => document.activeElement?.id);
    verifier("message trop long pour un lien mailto : rien ne s’ouvre, le statut l’explique, focus sur le message",
      liens.length === 0 && statut.length > 0 && !statut.startsWith("Votre messagerie s’ouvre") && focus === "message",
      `liens ouverts=${liens.length} ; statut="${statut.slice(0, 80)}" ; focus=${focus}`);
    await ctx.close();
  }

  // ---------- Demande d'événement : type et budget dans l'e-mail ----------
  {
    // Panne : les nouveaux champs sont affichés mais oubliés dans l'e-mail préparé.
    const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage();
    await p.goto(SITE + "#contact", { waitUntil: "networkidle" });
    const liens = await capterMailto(ctx, p);
    await remplir(p, "Un devis pour 120 personnes, merci.");
    await p.getByRole("button", { name: "Préparer l’e-mail" }).click();
    await p.waitForTimeout(600);
    const u = liens[0] ? new URL(liens[0]) : null;
    const corps = u?.searchParams.get("body") ?? "";
    verifier("demande d’événement : objet, type d’événement et budget dans l’e-mail",
      u?.searchParams.get("subject") === "Demande de devis : Repas ou événement" && corps.includes("Type d’événement : Mariage") && corps.includes("Budget par personne : 35 €"),
      corps.replace(/\r?\n/g, " / ").slice(0, 200));

    // Panne : passé à une mission, l'e-mail garde le type d'événement et le budget saisis avant.
    liens.length = 0;
    await p.locator('input[value="mission"]').check();
    await p.getByRole("button", { name: "Préparer l’e-mail" }).click();
    await p.waitForTimeout(600);
    const corps2 = liens[0] ? new URL(liens[0]).searchParams.get("body") : "";
    verifier("demande de mission : ni type d’événement ni budget dans l’e-mail",
      !!liens[0] && !corps2.includes("Type d’événement") && !corps2.includes("Budget"), corps2.replace(/\r?\n/g, " / ").slice(0, 200));
    await ctx.close();
  }

  // ---------- Statut relu à chaque envoi ----------
  {
    // Panne : au second envoi, le texte du statut est identique et les lecteurs d'écran ne le relisent pas.
    const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage();
    await p.goto(SITE + "#contact", { waitUntil: "networkidle" });
    await capterMailto(ctx, p);
    await remplir(p, "Un devis pour 120 personnes, merci.");
    await p.getByRole("button", { name: "Préparer l’e-mail" }).click();
    await p.waitForTimeout(600);
    await p.evaluate(() => {
      window.__longueurs = [];
      const s = document.getElementById("form-statut");
      new MutationObserver(() => window.__longueurs.push(s.textContent.trim().length))
        .observe(s, { childList: true, subtree: true, characterData: true });
    });
    await p.getByRole("button", { name: "Préparer l’e-mail" }).click();
    await p.waitForTimeout(800);
    const longueurs = await p.evaluate(() => window.__longueurs);
    verifier("second envoi : le statut est vidé puis rempli de nouveau", longueurs.includes(0) && longueurs[longueurs.length - 1] > 0, `longueurs successives=${longueurs.join(",")}`);
    await ctx.close();
  }
};
