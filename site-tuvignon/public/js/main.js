// Tuvignon : navigation de l'en-tête et formulaire de demande de devis.

// Tant que le polyfill n'est pas chargé, un navigateur ancien ne connaît ni
// :popover-open ni showPopover() : on vérifie avant de s'en servir.
const estOuvert = (element) => {
  if (!element.hasAttribute("popover")) return false;
  try {
    return element.matches(":popover-open");
  } catch {
    return false;
  }
};

const estVisible = (element) => element.getClientRects().length > 0;

// ---------- Animations à l'entrée dans l'écran ----------
// Seulement si le visiteur accepte le mouvement : la classe « anime » cache d'abord les
// éléments marqués data-anime, et « vu » les pose quand ils arrivent à l'écran. Sans
// JavaScript ou avec le mouvement réduit, rien n'est caché.
if ("IntersectionObserver" in window && matchMedia("(prefers-reduced-motion: no-preference)").matches) {
  document.documentElement.classList.add("anime");
  const vigie = new IntersectionObserver((entrees) => {
    for (const entree of entrees) {
      if (!entree.isIntersecting) continue;
      entree.target.classList.add("vu");
      vigie.unobserve(entree.target);
    }
  }, { rootMargin: "0px 0px -15% 0px" });
  document.querySelectorAll("[data-anime]").forEach((element) => vigie.observe(element));
  // À l'impression, tout doit être en place.
  addEventListener("beforeprint", () => document.querySelectorAll("[data-anime]").forEach((e) => e.classList.add("vu")));
}

// ---------- En-tête : menu replié ou liens en ligne selon la place disponible ----------
const header = document.querySelector(".site-header");
const inner = header.querySelector(".header-inner");
const menu = document.getElementById("site-menu");
const boutonMenu = header.querySelector(".menu-button");
let largeurConnue = 0;

function mettreEnPage() {
  const largeur = inner.clientWidth;
  const enLigne = header.classList.contains("is-wide");

  // Menu replié : on ne remesure que si l'en-tête s'est élargi,
  // sinon la mise en page oscille à chaque rétrécissement.
  if (!enLigne && largeur <= largeurConnue) {
    largeurConnue = largeur;
    return;
  }
  largeurConnue = largeur;

  const etaitOuvert = estOuvert(menu);
  const actif = document.activeElement;
  const focusDansNav = actif === boutonMenu || menu.contains(actif);

  // Mesure : on affiche la rangée en ligne et on regarde si elle déborde.
  header.classList.add("is-wide", "is-measuring");
  menu.removeAttribute("popover");
  const tientEnLigne = inner.scrollWidth <= inner.clientWidth;

  if (!tientEnLigne) {
    header.classList.remove("is-wide");
    menu.setAttribute("popover", "auto");
    if (etaitOuvert && typeof menu.showPopover === "function") menu.showPopover();
  }

  // Le focus ne doit pas rester sur un élément devenu invisible : bouton Menu
  // masqué quand les liens passent en ligne, lien caché quand le menu se replie.
  if (focusDansNav) {
    const cible = estVisible(actif) ? actif : tientEnLigne ? menu.querySelector("a") : boutonMenu;
    if (document.activeElement !== cible) cible.focus({ preventScroll: true });
  }

  requestAnimationFrame(() => header.classList.remove("is-measuring"));
}

// On observe l'en-tête (largeur de la fenêtre, zoom) et les éléments dont la largeur
// ne dépend pas de la mise en page choisie : la marque et le bouton d'appel changent
// quand les polices arrivent, en même temps que les liens. Observer la navigation
// elle-même relancerait la mesure à chaque changement qu'elle provoque.
const observateur = new ResizeObserver(() => mettreEnPage());
for (const element of [header, header.querySelector(".marque"), header.querySelector(".appel")]) {
  observateur.observe(element);
}

// ---------- Popover : polyfill servi par le site, pour les navigateurs qui ne le gèrent pas ----------
if (!Object.prototype.hasOwnProperty.call(HTMLElement.prototype, "popover")) {
  import("./vendor/popover-polyfill.min.js").catch(() => {
    // Sans popover, le bouton Menu n'ouvrirait rien : les liens restent affichés, sur un second rang.
    observateur.disconnect();
    menu.removeAttribute("popover");
    header.classList.remove("is-wide");
    header.classList.add("sans-popover");
  });
}

// Un lien du menu replié mène plus bas dans la page : on referme le menu.
menu.addEventListener("click", (event) => {
  if (event.target.closest("a") && estOuvert(menu)) menu.hidePopover();
});

// ---------- Formulaire ----------
const form = document.getElementById("form-devis");
const statut = document.getElementById("form-statut");
const modeleStatut = document.getElementById("statut-envoi");

// Les champs propres aux événements ne servent qu'aux demandes d'événement. Désactivés,
// ils sont masqués, ignorés par la validation et absents de l'e-mail.
const champsEvenement = document.getElementById("si-evenement");
const majChampsEvenement = () => {
  champsEvenement.disabled = !form.querySelector('input[name="sujet"][value="evenement"]').checked;
};
majChampsEvenement();
form.addEventListener("change", (event) => {
  if (event.target.name === "sujet") majChampsEvenement();
});

// Les liens « Proposer une mission », « Demander un devis »…
// cochent le bon type de demande.
document.addEventListener("click", (event) => {
  const lien = event.target.closest("a[data-sujet]");
  if (!lien) return;
  const choix = form.querySelector(`input[name="sujet"][value="${lien.dataset.sujet}"]`);
  if (!choix) return;
  choix.checked = true;
  majChampsEvenement();
  // Cocher par script ne déclenche pas « change » : on remet l'état d'erreur à jour.
  synchroniserGroupe(choix, false);
});

// La date souhaitée ne peut pas être passée (date locale du visiteur). On la recalcule
// au focus et à l'envoi, au cas où la page est restée ouverte jusqu'au lendemain.
const champDate = form.querySelector("#date");
const boutonEnvoi = form.querySelector('button[type="submit"]');
const fixerDateMin = () => {
  const aujourdhui = new Date();
  champDate.min = [
    aujourdhui.getFullYear(),
    String(aujourdhui.getMonth() + 1).padStart(2, "0"),
    String(aujourdhui.getDate()).padStart(2, "0"),
  ].join("-");
};
fixerDateMin();
champDate.addEventListener("focus", fixerDateMin);
// Le clic précède la validation, y compris pour un envoi par la touche Entrée.
boutonEnvoi.addEventListener("click", fixerDateMin);

// Accessibilité des erreurs : aria-invalid suit l'état visuel :user-invalid,
// et le message d'erreur n'est relié au champ que lorsqu'il est affiché.
const relierErreur = (champ, affichee) => {
  const idErreur = champ.dataset.error;
  if (!idErreur) return;
  const ids = (champ.getAttribute("aria-describedby") || "")
    .split(/\s+/)
    .filter((id) => id && id !== idErreur);
  if (affichee) ids.push(idErreur);
  if (ids.length) champ.setAttribute("aria-describedby", ids.join(" "));
  else champ.removeAttribute("aria-describedby");
};

const annonce = document.createElement("div");
annonce.setAttribute("aria-live", "polite");
annonce.className = "visuellement-cache";
document.body.append(annonce);
let minuterieAnnonce;
const dejaAnnonces = new WeakSet();

const texteLu = (noeud) => {
  const copie = noeud.cloneNode(true);
  copie.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  copie.querySelectorAll('[role="img"][aria-label]').forEach((n) => n.replaceWith(`${n.getAttribute("aria-label")} : `));
  return copie.textContent.replace(/\s+/g, " ").trim();
};

const annoncerErreur = (champ) => {
  const erreur = document.getElementById(champ.dataset.error);
  if (!erreur) return;
  const etiquette = champ.type === "radio"
    ? champ.closest("fieldset")?.querySelector("legend")
    : champ.labels?.[0];
  const prefixe = etiquette ? `${texteLu(etiquette)} : ` : "";
  clearTimeout(minuterieAnnonce);
  annonce.textContent = "";
  // On laisse d'abord le lecteur d'écran annoncer le champ suivant.
  minuterieAnnonce = setTimeout(() => {
    annonce.textContent = prefixe + texteLu(erreur);
  }, 500);
};

// :user-invalid n'existe pas dans les navigateurs anciens : on ne signale alors rien,
// comme la feuille de style.
const estEnErreur = (champ) => {
  try {
    return champ.matches(":user-invalid");
  } catch {
    return false;
  }
};

const synchroniser = (champ, annoncer = false) => {
  if (!champ.matches?.("input, textarea")) return;
  const invalide = estEnErreur(champ);
  if (invalide && annoncer && !dejaAnnonces.has(champ)) {
    annoncerErreur(champ);
    dejaAnnonces.add(champ);
  }
  if (!invalide) dejaAnnonces.delete(champ);
  champ.setAttribute("aria-invalid", String(invalide));
  relierErreur(champ, invalide);
};

const synchroniserGroupe = (champ, annoncer) => {
  if (champ.type === "radio") {
    form.querySelectorAll(`input[name="${champ.name}"]`).forEach((radio, i) => synchroniser(radio, annoncer && i === 0));
  } else {
    synchroniser(champ, annoncer);
  }
};

form.querySelectorAll("input, textarea").forEach((champ) => synchroniser(champ));
form.addEventListener("blur", (event) => synchroniserGroupe(event.target, true), true);
form.addEventListener("input", (event) => synchroniserGroupe(event.target, false));
form.addEventListener("change", (event) => synchroniserGroupe(event.target, true));
// Après un envoi refusé, le navigateur place le focus sur le premier champ en erreur :
// son message est lu avec lui, inutile de l'annoncer en plus.
form.addEventListener("invalid", (event) => {
  dejaAnnonces.add(event.target);
  synchroniser(event.target);
}, true);

// Envoi : on prépare un e-mail dans la messagerie du visiteur.
const sujets = {
  mission: "Mission de boucher",
  evenement: "Repas ou événement",
  camion: "Camion rôtissoire",
  autre: "Autre demande",
};

const formaterDate = (valeur) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${valeur}T00:00:00Z`));

// Au-delà d'environ 2 000 caractères, certaines messageries tronquent ou refusent le lien.
const LONGUEUR_MAX_LIEN = 2000;
const modeleTropLong = document.getElementById("statut-trop-long");
let minuterieStatut;

// On vide d'abord la zone de statut : un texte identique remis aussitôt ne serait pas relu.
const afficherStatut = (modele) => {
  clearTimeout(minuterieStatut);
  statut.replaceChildren();
  minuterieStatut = setTimeout(() => statut.replaceChildren(modele.content.cloneNode(true)), 150);
};

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const donnees = new FormData(form);
  const valeur = (nom) => String(donnees.get(nom) ?? "").trim();

  const lignes = ["Bonjour,", "", valeur("message"), "", `Nom : ${valeur("nom")}`];
  if (valeur("telephone")) lignes.push(`Téléphone : ${valeur("telephone")}`);
  if (valeur("type")) lignes.push(`Type d’événement : ${valeur("type")}`);
  if (valeur("date")) lignes.push(`Date souhaitée : ${formaterDate(valeur("date"))}`);
  if (valeur("lieu")) lignes.push(`Commune : ${valeur("lieu")}`);
  if (valeur("personnes")) lignes.push(`Nombre de personnes : ${valeur("personnes")}`);
  if (valeur("budget")) lignes.push(`Budget par personne : ${valeur("budget")} €`);

  const objet = `Demande de devis : ${sujets[valeur("sujet")] ?? "demande"}`;
  const lien = `mailto:${form.dataset.adresse}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(lignes.join("\r\n"))}`;

  if (lien.length > LONGUEUR_MAX_LIEN) {
    afficherStatut(modeleTropLong);
    form.querySelector("#message").focus();
    return;
  }

  window.location.href = lien;
  afficherStatut(modeleStatut);
});
