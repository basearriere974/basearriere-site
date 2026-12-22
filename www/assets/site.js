/* ============ RÉGLAGES À COMPLÉTER ============
   preouverture : true tant que la déclaration SAP n'est pas obtenue.
   Les blocs sur le crédit d'impôt disparaissent et un bandeau "Ouverture prochaine" s'affiche. */
const ZK = {
  preouverture: true,
  declarationSAP: "[n° de déclaration SAP]",
  // Adresse découpée pour échapper aux robots qui collectent les e-mails ;
  // à l'écran, l'arobase est remplacée par une étoile (voir emailAffiche)
  email: ["contact", "basearriere.com"].join(String.fromCharCode(64)),
  emailAffiche: "contact ✱ basearriere.com",
  telephone: "06 93 00 60 73",
  telephoneInternational: "+262693006073",
  whatsapp: "262693006073",
  // Adresses des pages, à compléter (ex. "https://www.instagram.com/votre-compte/")
  instagram: "https://www.instagram.com/base_arriere_/",
  facebook: "https://www.facebook.com/profile.php?id=61596092040525",
  linkedin: ""
};

(function(){
  if (ZK.preouverture) document.body.classList.add("preouverture");
  (function(){
    const pop = document.getElementById("preo-pop");
    if (!ZK.preouverture || !pop) return;
    try { if (sessionStorage.getItem("ba-preo-vue")) return; sessionStorage.setItem("ba-preo-vue", "1"); } catch (e) {}
    const avant = document.activeElement;
    pop.hidden = false; document.body.classList.add("preo-ouvert");
    const ok = pop.querySelector(".preo-ok"); setTimeout(function(){ (window.matchMedia("(hover: hover)").matches ? document.getElementById("preo-email") : ok).focus(); }, 60);
    function fermer(){
      if (pop.classList.contains("sortie")) return;
      document.removeEventListener("keydown", clavier);
      const fin = function(){ pop.hidden = true; pop.classList.remove("sortie"); document.body.classList.remove("preo-ouvert"); if (avant && avant.focus) avant.focus(); };
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) fin();
      else { pop.classList.add("sortie"); setTimeout(fin, 380); }
    }
    function clavier(e){
      if (e.key === "Escape") fermer();
      if (e.key === "Tab") { const f = Array.prototype.filter.call(pop.querySelectorAll("button, a[href], input:not([tabindex=\"-1\"])"), function(el){ return el.offsetParent !== null; }); const a = f[0], z = f[f.length-1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    }
    document.addEventListener("keydown", clavier);
    ok.addEventListener("click", fermer);
    pop.querySelector('[data-preo="lien"]').addEventListener("click", fermer);
    const pf = document.getElementById("preo-form"), msg = pf.querySelector(".preo-message"), envoi = pf.querySelector(".preo-envoi");
    const ouvertA = Date.now();
    function dire(t, err){ msg.textContent = t; msg.classList.toggle("erreur", !!err); }
    pf.addEventListener("submit", function(e){
      e.preventDefault();
      const email = pf.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { dire("Vérifiez votre adresse e-mail.", true); pf.email.focus(); return; }
      if (!pf.consentement.checked) { dire("Cochez la case pour accepter de recevoir nos e-mails.", true); pf.consentement.focus(); return; }
      const fd = new FormData(pf); fd.append("t", String(Date.now() - ouvertA));
      envoi.disabled = true; dire("Envoi en cours…");
      fetch("/inscription.php", {method:"POST", body:fd, credentials:"same-origin"})
        .then(function(r){ return r.json().then(function(d){ return {r:r, d:d}; }); })
        .then(function(x){
          envoi.disabled = false;
          if (x.d && x.d.ok) { pf.classList.add("envoye"); dire(x.d.code === "deja" ? "Vous êtes déjà inscrit. Merci, à très vite." : "Merci. Vous serez prévenu dès l’ouverture."); ok.focus(); return; }
          const c = x.d && x.d.code;
          dire(c === "email" ? "Vérifiez votre adresse e-mail." : c === "consentement" ? "Cochez la case pour accepter de recevoir nos e-mails." : c === "limite" ? "Trop de tentatives. Réessayez dans un moment." : "L’inscription n’a pas abouti. Réessayez, ou écrivez-nous à " + ZK.email + ".", true);
        })
        .catch(function(){
          envoi.disabled = false;
          window.location.href = "mailto:" + ZK.email + "?subject=" + encodeURIComponent("Me prévenir de l’ouverture") + "&body=" + encodeURIComponent("Bonjour,\n\nJe souhaite être prévenu de l’ouverture de Base Arrière et recevoir vos offres par e-mail.\n\nMon adresse : " + email + "\n");
          dire("Votre messagerie s’ouvre pour finaliser l’inscription.");
        });
    });
  })();
  const ROUTES = {"accueil": "/", "menage": "/menage/", "enfants": "/garde-enfants/", "prestations": "/aide-administrative/", "jardin": "/jardinage/", "uniforme": "/familles-militaires/", "qui-sommes-nous": "/qui-sommes-nous/", "rejoindre": "/nous-rejoindre/", "contact": "/contact/", "faq": "/faq/", "mentions": "/mentions-legales/", "confidentialite": "/confidentialite/"};
  const telLien = "tel:" + ZK.telephoneInternational;
  const waLien = "https://wa.me/" + ZK.whatsapp + "?text=" + encodeURIComponent("Bonjour Base Arrière, je souhaite des informations sur vos services.");

  // Boutons des rubriques
  const RUBRIQUES = [
    {id:"menage", nom:"L’Intendance", desc:"Ménage, repassage et entretien de la maison", c:"#3F4E3A"},
    {id:"enfants", nom:"La Relève", desc:"Garde d’enfants dès 3 ans et soutien scolaire", c:"#7A5620"},
    {id:"prestations", nom:"Le Bureau", desc:"Démarches, papiers et coup de main informatique", c:"#8E4329"},
    {id:"jardin", nom:"Le Terrain", desc:"Jardin et petit bricolage", c:"#4E5A2A"}
  ];
  function tuile(r){
    const a = document.createElement("a");
    a.className = "tuile"; a.href = ROUTES[r.id]; a.style.setProperty("--c", r.c);
    a.innerHTML = '<svg aria-hidden="true"><use href="#picto"/></svg><span><span class="t-nom">' + r.nom + '</span><span class="t-desc">' + r.desc + '</span></span><span class="t-voir">Découvrir</span>';
    return a;
  }
  document.querySelectorAll('[data-tuiles="grandes"]').forEach(function(nav){ RUBRIQUES.forEach(function(r){ nav.appendChild(tuile(r)); }); });
  const tplAutres = document.getElementById("tpl-autres");
  RUBRIQUES.forEach(function(r){
    const page = document.querySelector('.page[data-page="' + r.id + '"]'); if (!page) return;
    const frag = tplAutres.content.cloneNode(true);
    const nav = frag.querySelector(".tuiles-mini");
    RUBRIQUES.filter(function(x){ return x.id !== r.id; }).forEach(function(x){ nav.appendChild(tuile(x)); });
    page.appendChild(frag);
  });

  // Injecte le formulaire dans chaque page
  const tpl = document.getElementById("tpl-formulaire");
  const titres = {menage:"Un devis pour le ménage", enfants:"Un devis pour vos enfants", prestations:"Un devis pour l’administratif", jardin:"Un devis pour le jardin ou le bricolage", tous:"Demandez votre devis gratuit"};
  const services = {menage:"L’Intendance : ménage et repassage", enfants:"La Relève : garde d’enfants", prestations:"Le Bureau : aide administrative", jardin:"Le Terrain : jardinage et petit bricolage"};
  document.querySelectorAll("[data-formulaire]").forEach(function(zone, i){
    const cle = zone.dataset.formulaire;
    const frag = tpl.content.cloneNode(true);
    frag.querySelector(".titre-form").textContent = titres[cle];
    frag.querySelectorAll(".champ").forEach(function(c){
      const ctrl = c.querySelector("input,select,textarea"); if(!ctrl) return;
      ctrl.id = "f" + i + "-" + ctrl.name; c.querySelector("label").setAttribute("for", ctrl.id);
    });
    const cb = frag.querySelector("input[name=rgpd]"); cb.id = "f" + i + "-rgpd";
    const dateCtrl = frag.querySelector("input[name=date]"); dateCtrl.min = new Date(Date.now() - new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
    if (cle === "enfants") frag.querySelector("textarea[name=message]").placeholder = "Âge et classe des enfants, école, jours et horaires, soutien scolaire : matières et objectif…";
    if (cle === "jardin") frag.querySelector("textarea[name=message]").placeholder = "Surface du jardin, travaux souhaités, meubles à monter, fréquence…";
    if (services[cle]) frag.querySelector("select[name=service]").value = services[cle];
    frag.querySelector("form").dataset.cle = cle;
    if (services[cle]) frag.querySelector("form").dataset.service = services[cle];
    zone.appendChild(frag);
  });

  // Le Bureau : la liste des démarches n'apparaît que pour l'aide administrative ou informatique
  document.querySelectorAll("form.demande").forEach(function(form){
    const choix = form.querySelector(".demarches-bureau"), select = form.querySelector("select[name=service]");
    if (!choix || !select) return;
    function maj(){ choix.hidden = !/^Le Bureau|^Plusieurs/.test(select.value); }
    select.addEventListener("change", maj);
    form.addEventListener("reset", function(){ setTimeout(maj, 0); });
    maj();
  });

  // Coordonnées
  document.querySelectorAll("[data-zk]").forEach(function(el){
    const k = el.dataset.zk;
    if (k === "tel") { el.href = telLien; if (!el.children.length) el.textContent = ZK.telephone; }
    if (k === "whatsapp") el.href = waLien;
    if (k === "email") { el.href = "mailto:" + ZK.email; if (!el.children.length) { el.textContent = ZK.emailAffiche; el.title = "Remplacez ✱ par @"; } }
    if (k === "tel-texte") el.textContent = ZK.telephone;
    if (k === "email-texte") { el.textContent = ZK.emailAffiche; el.title = "Remplacez ✱ par @"; }
    if (k === "sap") el.textContent = ZK.declarationSAP;
    if (k === "instagram" || k === "facebook" || k === "linkedin") {
      if (ZK[k]) { el.href = ZK[k]; el.target = "_blank"; el.rel = "noopener noreferrer"; }
      else { el.removeAttribute("href"); }
    }
  });
  document.getElementById("annee").textContent = new Date().getFullYear();
  document.querySelectorAll(".defile-piste").forEach(function(piste){
    Array.from(piste.children).forEach(function(li){
      const copie = li.cloneNode(true);
      copie.setAttribute("aria-hidden", "true");
      copie.querySelectorAll("a").forEach(function(a){ a.tabIndex = -1; });
      piste.appendChild(copie);
    });
  });

  // ---------- Envoi des formulaires : serveur (PHP) si disponible, sinon messagerie ----------
  function chargerCaptcha(form){
    const verif = form.querySelector(".verif");
    const champ = verif.querySelector("input[name=captcha]");
    return fetch("/captcha.php?f=" + encodeURIComponent(form.dataset.cle), {cache:"no-store", credentials:"same-origin"})
      .then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(d){
        if (!d || !d.question) throw new Error("question");
        verif.querySelector(".q-captcha").textContent = "Vérification anti-robot : " + d.question;
        champ.value = ""; champ.required = true;
        verif.hidden = false;
        form.dataset.mode = "serveur";
        form.querySelectorAll(".mode-serveur").forEach(function(x){ x.hidden = false; });
      })
      .catch(function(){
        verif.hidden = true; champ.required = false;
        form.dataset.mode = "messagerie";
        form.querySelectorAll(".mode-serveur").forEach(function(x){ x.hidden = true; });
      });
  }
  function afficherRetour(form, texte, alerte){
    const r = form.querySelector(".retour");
    r.textContent = texte; r.classList.toggle("alerte", !!alerte); r.classList.add("visible");
  }
  function envoyer(form, sujet, corps, merci, donnees){
    const bouton = form.querySelector("button[type=submit]");
    if (form.dataset.mode !== "serveur") {
      afficherRetour(form, "Votre messagerie s’ouvre avec votre message déjà rédigé. Il vous suffit de l’envoyer. Si rien ne s’ouvre, appelez-nous.");
      window.location.href = "mailto:" + ZK.email + "?subject=" + encodeURIComponent(sujet) + "&body=" + encodeURIComponent(corps);
      return;
    }
    const fd = new FormData();
    fd.append("formulaire", form.dataset.cle);
    fd.append("sujet", sujet);
    fd.append("corps", corps);
    fd.append("donnees", JSON.stringify(donnees || {})); // une clé par colonne du tableau de suivi
    fd.append("email", (form.querySelector("input[name=email]") || {}).value || "");
    fd.append("captcha", form.querySelector("input[name=captcha]").value);
    fd.append("site_web", form.querySelector("input[name=site_web]").value);
    const cv = form.querySelector("input[name=cv]");
    if (cv && cv.files.length) fd.append("cv", cv.files[0]);
    const libelle = bouton.textContent;
    bouton.disabled = true; bouton.textContent = "Envoi en cours…";
    form.querySelector(".retour").classList.remove("visible");
    fetch("/envoi.php", {method:"POST", body:fd, credentials:"same-origin"})
      .then(function(r){ return r.json(); })
      .then(function(d){
        if (d.ok) {
          form.reset();
          if (form.dataset.service) form.querySelector("select[name=service]").value = form.dataset.service;
          form.querySelectorAll(".questionnaire").forEach(function(q){ q.hidden = true; });
          afficherRetour(form, merci);
          chargerCaptcha(form);
          return;
        }
        if (d.code === "captcha") {
          const err = form.querySelector(".verif .erreur");
          err.textContent = d.message;
          chargerCaptcha(form).then(function(){ form.querySelector("input[name=captcha]").focus(); });
          return;
        }
        if (d.code === "cv" && cv) { cv.closest(".champ").querySelector(".erreur").textContent = d.message; cv.focus(); }
        afficherRetour(form, d.message || "L’envoi a échoué. Appelez-nous ou écrivez-nous un e-mail.", true);
        chargerCaptcha(form);
      })
      .catch(function(){
        afficherRetour(form, "L’envoi a échoué. Vérifiez votre connexion, ou appelez-nous au " + ZK.telephone + ".", true);
      })
      .finally(function(){ bouton.disabled = false; bouton.textContent = libelle; });
  }
  function verifierCaptcha(form){
    if (form.dataset.mode !== "serveur") return true;
    const champ = form.querySelector("input[name=captcha]"), err = form.querySelector(".verif .erreur");
    const ok = /^\d{1,3}$/.test(champ.value.trim());
    err.textContent = ok ? "" : "Répondez à la question anti-robot, en chiffres.";
    champ.setAttribute("aria-invalid", ok ? "false" : "true");
    return ok;
  }
  function verifierCv(form){
    const cv = form.querySelector("input[name=cv]");
    if (!cv || !cv.files.length) return true;
    const f = cv.files[0], err = cv.closest(".champ").querySelector(".erreur");
    let msg = "";
    if (f.size > 4 * 1024 * 1024) msg = "Le fichier dépasse 4 Mo.";
    else if (!/\.(pdf|docx?|jpe?g|png)$/i.test(f.name)) msg = "Envoyez un PDF, un document Word ou une photo (JPG, PNG).";
    err.textContent = msg;
    return !msg;
  }

  // Envoi des demandes de devis
  document.querySelectorAll("form.demande").forEach(function(form){
    form.addEventListener("submit", function(e){
      e.preventDefault();
      let ok = true;
      form.querySelectorAll(".champs .champ").forEach(function(c){
        const ctrl = c.querySelector("input,select,textarea"), err = c.querySelector(".erreur");
        if (!ctrl || !err) return;
        let msg = "";
        if (ctrl.required && !ctrl.value.trim()) msg = "Ce champ est nécessaire pour vous recontacter.";
        else if (ctrl.type === "email" && ctrl.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ctrl.value)) msg = "Vérifiez l’adresse e-mail.";
        else if (ctrl.name === "tel" && ctrl.value.replace(/\D/g,"").length < 9) msg = "Indiquez un numéro complet.";
        err.textContent = msg;
        ctrl.setAttribute("aria-invalid", msg ? "true" : "false");
        if (msg && ok) { ctrl.focus(); ok = false; }
      });
      const cb = form.querySelector("input[name=rgpd]"), errCb = form.querySelector(".erreur-rgpd");
      errCb.textContent = cb.checked ? "" : "Cochez cette case pour que nous puissions traiter votre demande.";
      if (!cb.checked) ok = false;
      if (!verifierCaptcha(form)) { if (ok) form.querySelector("input[name=captcha]").focus(); ok = false; }
      if (!ok) return;
      const d = Object.fromEntries(new FormData(form));
      const blocDemarches = form.querySelector(".demarches-bureau");
      const demarches = (blocDemarches && !blocDemarches.hidden) ? Array.from(blocDemarches.querySelectorAll("input:checked")).map(function(x){ return x.value; }) : [];
      const corps = [
        "Nom : " + d.nom, "Téléphone : " + d.tel, "E-mail : " + (d.email || "non renseigné"),
        "Commune : " + d.commune, "Service : " + d.service,
        "Démarches : " + (demarches.length ? demarches.join(", ") : "non précisées"),
        "Date souhaitée : " + (d.date ? d.date.split("-").reverse().join("/") : "non précisée"),
        "Heure souhaitée : " + (d.heure || "non précisée"),
        "Urgent : " + (d.urgent ? "OUI" : "non"), "", "Besoin :", d.message || "(non précisé)"
      ].join("\r\n");
      const sujet = (d.urgent ? "URGENT - " : "") + "Demande : " + d.service + " (" + d.commune + ")" + (d.date ? " le " + d.date.split("-").reverse().join("/") : "");
      envoyer(form, sujet, corps, "Merci, votre demande est bien envoyée. Nous vous rappelons rapidement pour convenir d’un rendez-vous.", {
        "Nom": d.nom, "Téléphone": d.tel, "E-mail": d.email || "", "Commune": d.commune, "Service": d.service,
        "Urgent": d.urgent ? "OUI" : "", "Date souhaitée": d.date ? d.date.split("-").reverse().join("/") : "",
        "Heure souhaitée": d.heure || "", "Démarches": demarches.join(", "), "Besoin": d.message || ""
      });
    });
  });

  // Candidature : questionnaires par métier
  document.querySelectorAll("form.candidature").forEach(function(form){
    function majQuestionnaires(){
      const coches = Array.from(form.querySelectorAll('input[name=metiers]:checked')).map(function(x){ return x.value; });
      form.querySelectorAll(".questionnaire").forEach(function(qz){ qz.hidden = !qz.dataset.pour.split("|").some(function(m){ return coches.indexOf(m) !== -1; }); });
    }
    form.querySelectorAll('input[name=metiers]').forEach(function(x){ x.addEventListener("change", majQuestionnaires); });
    // Critères indispensables : message immédiat
    form.querySelectorAll(".choix[data-ok]").forEach(function(g){
      g.addEventListener("change", function(){
        const v = (g.querySelector("input:checked") || {}).value;
        const err = g.nextElementSibling;
        err.textContent = (v && g.dataset.ok.split("|").indexOf(v) === -1) ? g.dataset.msg : "";
      });
    });

    form.addEventListener("submit", function(e){
      e.preventDefault();
      let premier = null;
      function signaler(el, msg, err){ err.textContent = msg; if (msg && !premier) premier = el; }
      // Champs simples
      form.querySelectorAll(".champs .champ:not(.questionnaire):not(.mode-serveur)").forEach(function(c){
        const err = c.querySelector(":scope > .erreur"); if (!err) return;
        if (c.hidden) { err.textContent = ""; return; }
        if (c.tagName === "FIELDSET") {
          const vide = !c.querySelector("input:checked");
          let msgG = "";
          if (vide && c.querySelector('[data-groupe="metiers"]')) msgG = "Choisissez au moins un métier.";
          if (vide && c.querySelector('[data-groupe="zones"]')) msgG = "Choisissez au moins une zone.";
          const oblig = c.querySelector("[data-obligatoire]");
          if (vide && oblig) msgG = oblig.dataset.obligatoire;
          signaler(c.querySelector("input"), msgG, err);
          return;
        }
        const ctrl = c.querySelector("input,select,textarea"); let msg = "";
        if (ctrl.required && !ctrl.value.trim()) msg = "Ce champ est obligatoire.";
        else if (ctrl.type === "email" && ctrl.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ctrl.value)) msg = "Vérifiez l’adresse e-mail.";
        else if (ctrl.name === "tel" && ctrl.value.replace(/\D/g,"").length < 9) msg = "Indiquez un numéro complet.";
        else if (ctrl.name === "cp" && !/^\d{5}$/.test(ctrl.value.trim())) msg = "Indiquez un code postal à 5 chiffres.";
        else if (ctrl.name === "siret" && ctrl.value.trim() && ctrl.value.replace(/\D/g,"").length !== 14) msg = "Un numéro SIRET compte 14 chiffres.";
        else if (/^tarif_/.test(ctrl.name) && ctrl.value.trim() && !/^\d{1,3}([.,]\d{1,2})?$/.test(ctrl.value.trim())) msg = "Indiquez un montant, par exemple 18 ou 18,50.";
        ctrl.setAttribute("aria-invalid", msg ? "true" : "false");
        signaler(ctrl, msg, err);
      });
      // Questionnaires visibles
      let elimine = false;
      form.querySelectorAll(".questionnaire:not([hidden]) .choix").forEach(function(g){
        const err = g.nextElementSibling, coche = g.querySelectorAll("input:checked");
        let msg = "";
        if (g.dataset.requis && !coche.length) msg = "Merci de répondre à cette question.";
        else if (g.dataset.ok && coche.length && g.dataset.ok.split("|").indexOf(coche[0].value) === -1) { msg = g.dataset.msg; elimine = true; }
        signaler(g.querySelector("input"), msg, err);
      });
      const cb = form.querySelector("input[name=rgpd]"), errCb = form.querySelector(".erreur-rgpd");
      const champCv = form.querySelector("input[name=cv]");
      if (!verifierCv(form)) { const errCv = champCv.closest(".champ").querySelector(".erreur"); signaler(champCv, errCv.textContent, errCv); }
      if (!verifierCaptcha(form)) signaler(form.querySelector("input[name=captcha]"), form.querySelector(".verif .erreur").textContent, form.querySelector(".verif .erreur"));
      signaler(cb, cb.checked ? "" : "Cochez cette case pour que nous puissions étudier votre candidature.", errCb);
      if (premier) { premier.focus(); premier.scrollIntoView({block:"center", behavior:"smooth"}); return; }

      const fd = new FormData(form);
      const metiers = fd.getAll("metiers"), dispos = fd.getAll("dispos"), zones = fd.getAll("zones");
      const lignes = [
        "Nom : " + fd.get("nom"), "Prénom : " + fd.get("prenom"),
        "Téléphone : " + fd.get("tel"), "E-mail : " + fd.get("email"),
        "Adresse : " + fd.get("adresse") + ", " + fd.get("cp") + " " + fd.get("commune"),
        "Zones d’intervention : " + zones.join(", "),
        "Prestations : " + metiers.join(", "),
        "Disponibilités : " + (dispos.join(", ") || "non précisées"),
        "Heures par semaine : " + (fd.get("heures") || "non précisées"),
        "Déplacements : " + fd.get("vehicule"),
        "Références : " + fd.get("references"),
        "Situation : " + fd.get("statut")
      ];
      const emploi = /salarié|deux/.test(fd.get("statut")), deux = /deux/.test(fd.get("statut"));
      const temps = emploi ? fd.getAll("temps").join(", ") : "", debut = emploi && fd.get("debut") ? fd.get("debut").split("-").reverse().join("/") : "";
      if (emploi) lignes.push("", "--- EMPLOI RECHERCHÉ ---", "Temps de travail : " + temps, "Disponible à partir du : " + (debut || "non précisé"));
      if (!/salarié/.test(fd.get("statut"))) {
        const siret = (fd.get("siret") || "").replace(/\D/g, "");
        lignes.push("", "--- ENTREPRISE ---",
          "Nom : " + (fd.get("entreprise") || "non précisé"),
          "SIRET : " + (/crée/.test(fd.get("statut")) ? "création en cours" : siret || "non renseigné"),
          "Déclaré(e) SAP : " + fd.get("sap") + (fd.get("sap") === "Oui" ? ", n° " + fd.get("sap_numero") : ""));
        if (fd.get("sap") === "Oui") lignes.push("Activités déclarées : " + (fd.get("sap_activites") || "non précisées"));
        if (!deux) lignes.push("Assurance RC pro : " + fd.get("rcpro"), "Facture la TVA : " + fd.get("tva"));
        lignes.push("", "--- TARIFS (HT par heure) ---");
        form.querySelectorAll("[data-tarif]:not([hidden])").forEach(function(c){ lignes.push(c.dataset.tarif + " : " + (c.querySelector("input").value.trim() ? c.querySelector("input").value.trim() + " €" : "non renseigné")); });
        lignes.push("Soir, nuit, dimanche, fériés : " + (fd.get("majoration") || "non précisé"), "Frais de déplacement : " + (fd.get("deplacement") || "non précisés"));
      }
      form.querySelectorAll(".questionnaire:not([hidden])").forEach(function(qz){
        lignes.push("", "--- " + qz.querySelector("h3").textContent.replace(/^Questions : /, "").toUpperCase() + " ---");
        qz.querySelectorAll(".question").forEach(function(qq){
          const titre = qq.querySelector("legend").textContent.replace(/\s*\(facultatif\)/, "");
          const rep = Array.from(qq.querySelectorAll("input:checked")).map(function(x){ return x.value; }).join(", ");
          lignes.push(titre + " : " + (rep || "non renseigné"));
        });
      });
      lignes.push("", "Un mot sur moi :", fd.get("experience") || "(rien)");
      if (form.dataset.mode !== "serveur") lignes.push("", "(Vous pouvez joindre votre CV à ce message.)");
      else lignes.push("", "CV joint : " + (form.querySelector("input[name=cv]").files.length ? "oui" : "non"));
      const independant = !/salarié/.test(fd.get("statut")), sapOui = independant && fd.get("sap") === "Oui";
      const si = function(condition, nom){ return condition ? (fd.get(nom) || "") : ""; };
      const donnees = {
        "Nom": fd.get("nom"), "Prénom": fd.get("prenom"), "Téléphone": fd.get("tel"), "E-mail": fd.get("email"),
        "Adresse": fd.get("adresse"), "Code postal": fd.get("cp"), "Ville": fd.get("commune"),
        "Situation": fd.get("statut"), "Temps de travail": temps, "Disponible à partir du": debut, "Entreprise": si(independant && !deux, "entreprise"),
        "SIRET": si(independant && !/crée/.test(fd.get("statut")), "siret").replace(/\D/g, ""),
        "SAP": si(independant, "sap"), "Numéro SAP": si(sapOui, "sap_numero"), "Activités SAP": si(sapOui, "sap_activites"),
        "RC pro": si(independant && !deux, "rcpro"), "TVA": si(independant && !deux, "tva"),
        "Prestations": metiers.join(", "), "Zones": zones.join(", "), "Disponibilités": dispos.join(", "),
        "Heures par semaine": fd.get("heures") || "", "Déplacements": fd.get("vehicule"), "Références": fd.get("references"),
        "Majorations": si(independant, "majoration"), "Frais de déplacement": si(independant, "deplacement")
      };
      if (independant) form.querySelectorAll("[data-tarif]:not([hidden])").forEach(function(c){ donnees["€ HT/h " + c.dataset.tarif] = c.querySelector("input").value.trim().replace(".", ","); });
      const sujet = "Candidature : " + fd.get("prenom") + " " + fd.get("nom") + " - " + metiers.join(", ") + " (" + fd.get("commune") + ")";
      envoyer(form, sujet, lignes.join("\n"), "Merci, votre candidature est bien envoyée. Nous vous répondons dans les meilleurs délais.", donnees);
    });
  });

  // Vérification anti-robot : une question par formulaire
  document.querySelectorAll("form.candidature").forEach(function(form){ form.dataset.cle = "candidature"; });
  // Chargement l’un après l’autre : la première réponse crée la session, les suivantes la réutilisent.
  const formsVerif = Array.from(document.querySelectorAll("form.demande, form.candidature"));
  formsVerif.reduce(function(p, form){ return p.then(function(){ return chargerCaptcha(form); }); }, Promise.resolve());
  formsVerif.forEach(function(form){
    form.querySelector(".autre-q").addEventListener("click", function(){
      form.querySelector(".verif .erreur").textContent = "";
      chargerCaptcha(form).then(function(){ form.querySelector("input[name=captcha]").focus(); });
    });
  });

  // Page courante : surligne l'onglet correspondant
  (function(){
    const page = document.querySelector(".page");
    if (!page) return;
    const h = page.dataset.page;
    document.querySelectorAll(".onglets a, .cta-equipe").forEach(function(a){
      if (a.dataset.route === h && h !== "accueil") a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current");
    });
    const actif = document.querySelector('.onglets a[aria-current="page"]'), nav = document.querySelector(".onglets");
    if (actif && nav && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = actif.offsetLeft - 16;
  })();

  // Filtres du répertoire des aides
  document.querySelectorAll(".filtres-aides button").forEach(function(b){
    b.addEventListener("click", function(){
      document.querySelectorAll(".filtres-aides button").forEach(function(x){ x.classList.toggle("actif", x === b); });
      const f = b.dataset.filtre;
      document.querySelectorAll(".aides .aide").forEach(function(a){
        a.hidden = !(f === "tout" || a.querySelector(".aide-cat").textContent === f);
      });
    });
  });

  // Logo animé : montée en grade à l'apparition, garde-à-vous au survol
  (function(){
    const calme = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const logos = Array.from(document.querySelectorAll(".logo-anim, .heros .illus"));
    function jouer(el){
      el.classList.remove("pret","garde"); void el.getBoundingClientRect(); el.classList.add("joue");
      const c1 = el.querySelector(".c1");
      if (c1) c1.addEventListener("animationend", function fin(){ c1.removeEventListener("animationend", fin); el.classList.replace("joue","pret"); });
    }
    if (calme) { logos.forEach(function(el){ el.classList.add("pret"); }); return; }
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(function(entrees){
        entrees.forEach(function(e){ if (e.isIntersecting && e.target.getBoundingClientRect().width) { jouer(e.target); io.unobserve(e.target); } });
      }, {threshold:.6});
      logos.forEach(function(el){ io.observe(el); });
    } else logos.forEach(jouer);
    const illus = document.querySelector(".heros .illus");
    if (illus) illus.addEventListener("click", function(){
      if (!illus.classList.contains("pret")) return;
      illus.classList.remove("garde"); void illus.getBoundingClientRect(); illus.classList.add("garde");
      setTimeout(function(){ illus.classList.remove("garde"); }, 900);
    });
  })();

  document.querySelectorAll("[data-reserver]").forEach(function(b){
    b.addEventListener("click", function(){
      const zone = document.getElementById(b.dataset.reserver);
      zone.scrollIntoView({behavior:"smooth"});
      const champ = zone.querySelector("input[name=date]");
      if (champ) setTimeout(function(){ champ.focus({preventScroll:true}); }, 500);
    });
  });
  document.querySelectorAll("[data-scroll]").forEach(function(b){
    b.addEventListener("click", function(){ document.getElementById(b.dataset.scroll).scrollIntoView({behavior:"smooth"}); });
  });
})();
/* =====================================================================
   Assistant Base Arrière : réponses rédigées à l’avance, sans IA ni
   service extérieur. Pour modifier une réponse, changez le texte dans
   REPONSES. Pour qu’une question mène à une réponse, ajoutez des mots
   dans MOTS (sans accents, en minuscules).
   ===================================================================== */
(function(){
  var b = document.getElementById("chat-bouton"), p = document.getElementById("chat-panneau");
  if (!b || !p || typeof ZK === "undefined") return;
  var fil = document.getElementById("chat-fil"), form = document.getElementById("chat-saisie"), champ = document.getElementById("chat-texte");
  var PRE = !!ZK.preouverture;
  var WA = "mailto:" + ZK.email + "?subject=" + encodeURIComponent("Une question pour Base Arrière");
  var TEL = "tel:" + ZK.telephoneInternational;
  var lien = function(h, t){ return '<a href="' + h + '">' + t + '</a>'; };

  var MENU = [["services","Nos services"],["enfants","Garde d’enfants"],["militaires","Familles de militaires"],["devis","Devis et tarifs"],["zone","Où intervenez-vous ?"],["credit","Crédit d’impôt"],["urgence","C’est urgent"],["humain","Parler à quelqu’un"]];
  var CONTACT = [["@tel","Appeler"],["@wa","Écrire un e-mail"]];

  var REPONSES = {
    accueil: {t:"<p>Bonjour, Naïs et Lina sont à votre écoute. Cet assistant répond tout de suite aux questions courantes ; pour le reste, elles prennent le relais par téléphone ou par e-mail.</p><p>Que cherchez-vous ? Vous pouvez aussi lire nos " + lien("/faq/","questions fréquentes") + ".</p>", c:MENU},
    services: {t:"<p>Nous intervenons à domicile dans quatre domaines :</p><ul><li>" + lien("/menage/","L’Intendance") + " : ménage, repassage et entretien intérieur</li><li>" + lien("/garde-enfants/","La Relève") + " : garde d’enfants de plus de 3 ans et soutien scolaire</li><li>" + lien("/aide-administrative/","Le Bureau") + " : aide administrative et assistance informatique</li><li>" + lien("/jardinage/","Le Terrain") + " : jardinage et petit bricolage</li></ul>", c:[["devis","Demander un devis"],["zone","Où intervenez-vous ?"]]},
    menage: {t:"<p>" + lien("/menage/","L’Intendance") + " s’occupe du ménage, du linge (lavage, repassage, rangement) et de l’entretien intérieur, de façon régulière ou ponctuelle.</p><p>Nous assurons aussi le ménage de déménagement ou d’emménagement, avant la remise des clés.</p>", c:[["presence","Dois-je être présent ?"],["materiel","Qui fournit les produits ?"],["devis","Demander un devis"]]},
    enfants: {t:"<p>" + lien("/garde-enfants/","La Relève") + " garde les enfants à partir de 3 ans, chez vous : après l’école, le mercredi, pendant les vacances, et aussi le soir, la nuit ou le week-end sur réservation. Nous proposons aussi du soutien scolaire à domicile.</p><p>Pour les moins de 3 ans, ce n’est pas possible pour l’instant : cette garde demande un agrément de l’État.</p>", c:[["militaires","Je suis militaire ou gendarme"],["devis","Demander un devis"]]},
    admin: {t:"<p>" + lien("/aide-administrative/","Le Bureau") + " vous aide à domicile pour vos papiers (courrier, classement, démarches courantes) et pour l’informatique du quotidien.</p>", c:[["devis","Demander un devis"],["humain","Poser ma question à l’équipe"]]},
    jardin: {t:"<p>" + lien("/jardinage/","Le Terrain") + " entretient votre jardin (tonte, taille, désherbage) et s’occupe du petit bricolage : montage de meubles, petites réparations, petits équipements.</p>", c:[["materiel","Qui fournit le matériel ?"],["devis","Demander un devis"]]},
    militaires: {t:"<p>Militaires, gendarmes et civils de la Défense : certaines aides de l’action sociale des armées, comme la compensation de l’absence versée par l’IGESA, peuvent rembourser une partie de nos prestations, par exemple la garde de vos enfants en horaires atypiques.</p><p>Nos factures indiquent ce que l’action sociale demande. Toutes les aides et leurs conditions sont sur la page " + lien("/familles-militaires/","Familles en uniforme") + ".</p>", c:[["enfants","Garde d’enfants"],["humain","Poser ma question à l’équipe"]]},
    devis: {t:"<p>Le devis est gratuit et sans engagement. Nous étudions votre besoin à distance, par téléphone ou en visio, puis vous recevez un devis détaillé : prestations, heures et prix. Vous ne vous engagez qu’en l’acceptant.</p><p>" + (PRE ? "Nos tarifs horaires seront publiés sur le site à l’ouverture." : "Nos tarifs horaires sont affichés dans nos " + lien("/mentions-legales/","mentions légales") + ".") + "</p><p>" + lien("/contact/","Demander mon devis") + "</p>", c:[["zone","Où intervenez-vous ?"],["humain","Parler à quelqu’un"]]},
    zone: {t:"<p>Nous intervenons partout sur l’île de La Réunion, depuis notre agence de Saint-Pierre. Indiquez simplement votre commune dans votre " + lien("/contact/","demande de devis") + ".</p>", c:[["services","Nos services"],["devis","Devis et tarifs"]]},
    /* Crédit d’impôt : à revérifier après l’adoption de la loi de finances 2027 */
    credit: PRE
      ? {t:"<p>Base Arrière est en cours de création. Les avantages fiscaux des services à la personne sont réservés aux organismes déclarés : nous vous en détaillerons les conditions dès notre ouverture.</p>", c:[["ouverture","Quand ouvrez-vous ?"],["humain","Poser ma question à l’équipe"]]}
      : {t:"<p>Nos prestations ouvrent droit au crédit d’impôt des services à la personne : 50 % des sommes versées, dans la limite des plafonds légaux (en principe 12 000 € par an, majorés de 1 500 € par enfant à charge). Jardinage, petit bricolage et assistance informatique ont des sous-plafonds.</p><p>Le montant exact dépend de votre situation : vérifiez-le sur impots.gouv.fr.</p>", c:[["devis","Demander un devis"],["humain","Poser ma question à l’équipe"]]},
    urgence: {t:"<p>Pour une urgence, le plus rapide est de nous appeler : les demandes urgentes passent en priorité.</p>", c:CONTACT},
    humain: {t:"<p>Bien sûr. Appelez-nous ou écrivez-nous un e-mail : votre message arrive directement à l’équipe. Nous répondons sous 24 heures ouvrées, et en priorité aux urgences.</p>", c:CONTACT},
    presence: {t:"<p>Non, vous n’avez pas besoin d’être là. Beaucoup de familles nous confient leurs clés : la remise est notée par écrit et les clés sont gardées de façon sécurisée.</p>", c:[["devis","Demander un devis"],["services","Nos services"]]},
    materiel: {t:"<p>Pour le ménage, nous travaillons avec vos produits et votre matériel, et nous vous indiquons ce qu’il faut prévoir. Pour le jardin et le bricolage, le devis précise ce que vous fournissez et ce que l’intervenant apporte.</p>", c:[["devis","Demander un devis"]]},
    recrutement: {t:"<p>Vous souhaitez travailler avec nous ? Ménage, garde d’enfants, administratif, soutien scolaire ou jardinage : déposez votre candidature sur la page " + lien("/nous-rejoindre/","Nous rejoindre") + ", avec votre CV si vous en avez un.</p>", c:[["humain","Poser une question"]]},
    ouverture: {t: PRE ? "<p>Base Arrière ouvre prochainement à La Réunion. Vous pouvez déjà nous envoyer une " + lien("/contact/","demande de devis") + " ou nous écrire : nous vous recontactons.</p>" : "<p>Nous sommes ouverts. Envoyez-nous une " + lien("/contact/","demande de devis") + " ou appelez-nous.</p>", c:[["devis","Devis et tarifs"],["humain","Parler à quelqu’un"]]},
    merci: {t:"<p>Avec plaisir. Une autre question ?</p>", c:MENU},
    inconnu: {t:"<p>Je n’ai pas de réponse sûre à cette question. Le mieux est de la poser directement à l’équipe, ou de consulter nos " + lien("/faq/","questions fréquentes") + ".</p>", c:CONTACT.concat([["@menu","Voir les sujets"]])}
  };

  var MOTS = {
    urgence: ["urgent","urgence","vite","aujourd","ce soir","demain","rapidement","au plus tot"],
    humain: ["humain","quelqu","conseill","appeler","appel","telephone","numero","whatsapp","parler","joindre","contacter","rappel"],
    recrutement: ["recrut","emploi","travailler chez","travailler avec","candidat","job","cv","poste","embauch"],
    militaires: ["militaire","gendarme","armee","defense","igesa","mutation","mute","compensation","absence","uniforme","mission","opex","regiment","marine","aviation"],
    credit: ["credit","impot","fiscal","deduct","50 %","50%","avance immediate","cesu","reduction"],
    enfants: ["enfant","garde","nounou","nanny","baby","bebe","ecole","devoir","soutien scolaire","cours","mercredi","vacances scolaires","sortie d","petits"],
    devis: ["devis","prix","tarif","cout","combien","euro","€","cher","facture","payer","paiement"],
    zone: ["zone","commune","ou intervenez","quelle ville","secteur","tampon","saint-","saint ","st ","nord","sud","ouest","l est","ile","deplac","loin","agence"],
    presence: ["present","presence","cle","cles","absent pendant","pas la"],
    materiel: ["materiel","produit","aspirateur","outil","fourni"],
    menage: ["menage","repassage","linge","nettoyage","vitre","entretien interieur","demenag","emmenag","etat des lieux","poussiere","sol"],
    jardin: ["jardin","pelouse","haie","tonte","tondre","bricol","meuble","debroussaill","arbre","plante","reparation"],
    admin: ["administratif","administration","papier","courrier","dossier","classement","informatique","ordinateur","imprimante","demarche"],
    ouverture: ["ouvert","ouverture","quand","lancement","commencez","debut"],
    services: ["service","proposez","faites","activite","prestations"],
    merci: ["merci","parfait","super","top","genial"],
    accueil: ["bonjour","salut","hello","bonsoir","coucou"]
  };
  var ORDRE = ["urgence","recrutement","militaires","credit","enfants","presence","materiel","devis","zone","menage","jardin","admin","humain","ouverture","services","merci","accueil"];

  function norm(t){ return (" " + t + " ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ").replace(/\s+/g, " "); }
  function trouver(t){
    var n = norm(t), meilleur = null, score = 0;
    ORDRE.forEach(function(cle){
      var sc = 0; MOTS[cle].forEach(function(m){ if (n.indexOf(m) !== -1) sc += m.length > 4 ? 2 : 1; });
      if (sc > score) { score = sc; meilleur = cle; }
    });
    return meilleur || "inconnu";
  }
  function defiler(){ fil.scrollTop = fil.scrollHeight; }
  function retirerChoix(){ fil.querySelectorAll(".chat-choix").forEach(function(x){ x.remove(); }); }
  function choix(liste){
    var d = document.createElement("div"); d.className = "chat-choix";
    liste.forEach(function(c){
      var el;
      if (c[0] === "@wa" || c[0] === "@tel") {
        el = document.createElement("a"); el.href = c[0] === "@wa" ? WA : TEL; el.className = c[0] === "@wa" ? "wa" : "tel";
        
      } else {
        el = document.createElement("button"); el.type = "button";
        el.addEventListener("click", function(){ moi(c[1]); repondre(c[0] === "@menu" ? "accueil" : c[0]); });
      }
      el.textContent = c[1]; d.appendChild(el);
    });
    fil.appendChild(d);
  }
  function moi(t){ retirerChoix(); var m = document.createElement("div"); m.className = "chat-msg chat-moi"; m.textContent = t; fil.appendChild(m); defiler(); }
  function repondre(cle, immediat){
    var r = REPONSES[cle] || REPONSES.inconnu;
    var ecrit = document.createElement("div"); ecrit.className = "chat-ecrit"; ecrit.innerHTML = "<i></i><i></i><i></i>";
    if (!immediat) { fil.appendChild(ecrit); defiler(); }
    setTimeout(function(){
      ecrit.remove();
      var m = document.createElement("div"); m.className = "chat-msg chat-bot"; m.innerHTML = r.t; fil.appendChild(m);
      if (r.c && r.c.length) choix(r.c);
      defiler();
    }, immediat ? 0 : 550);
  }
  var demarre = false;
  function ouvrir(){
    p.hidden = false; b.setAttribute("aria-expanded","true");
    if (!demarre) { demarre = true; repondre("accueil", true); }
    if (window.matchMedia("(hover: hover)").matches) champ.focus();
  }
  function fermer(retour){ p.hidden = true; b.setAttribute("aria-expanded","false"); if (retour) b.focus(); }
  b.addEventListener("click", function(){ p.hidden ? ouvrir() : fermer(true); });
  p.querySelector(".chat-fermer").addEventListener("click", function(){ fermer(true); });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape" && !p.hidden) fermer(true); });
  fil.addEventListener("click", function(e){ var a = e.target.closest("a"); if (a && a.getAttribute("href").charAt(0) === "#" && window.matchMedia("(max-width: 600px)").matches) fermer(false); });
  form.addEventListener("submit", function(e){
    e.preventDefault();
    var t = champ.value.trim(); if (!t) return;
    champ.value = ""; moi(t); repondre(trouver(t));
  });
})();

// Apparition progressive des modules au défilement (tuiles, étapes, engagements…)
(function(){
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  function lancer(){
    var cibles = document.querySelectorAll(".section .entete-section, .tuiles > .tuile, .tuiles-mini > *, .parcours-intro, .parcours-liste > li, .atouts > *, .mutation, .fiscal .wrap > *, .faq details, .portrait");
    if (!cibles.length) return;
    var io = new IntersectionObserver(function(entrees){
      // les éléments qui arrivent ensemble apparaissent l'un après l'autre (de gauche à droite, de haut en bas)
      var arrives = entrees.filter(function(e){ return e.isIntersecting; }).map(function(e){ return e.target; });
      arrives.sort(function(a, b){ var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return (ra.top - rb.top) || (ra.left - rb.left); });
      arrives.forEach(function(t, n){
        t.style.setProperty("--retard", (n * 170) + "ms");
        t.classList.add("vu"); io.unobserve(t);
        setTimeout(function(){ t.classList.remove("apparait","vu"); t.style.removeProperty("--retard"); }, 1800 + n * 170);
      });
    }, {threshold:.22, rootMargin:"0px 0px -10% 0px"});
    cibles.forEach(function(el){
      el.classList.add("apparait");
      io.observe(el);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function(){ setTimeout(lancer, 0); });
  else setTimeout(lancer, 0);
})();

// Parcours : le point suit le défilement le long du fil
(function(){
  var ol = document.querySelector(".parcours-liste");
  if (!ol) return;
  var etapes = Array.prototype.slice.call(ol.children);
  var attente = false;
  function maj(){
    attente = false;
    var r = ol.getBoundingClientRect();
    var pos = Math.max(0, Math.min(r.height, innerHeight * 0.55 - r.top));
    ol.style.setProperty("--pos", pos.toFixed(1) + "px");
    ol.style.setProperty("--vis", (r.top < innerHeight * 0.55 && r.bottom > innerHeight * 0.1) ? 1 : 0);
    etapes.forEach(function(li){
      var y = li.offsetTop + 12;
      li.classList.toggle("atteint", pos >= y);
    });
  }
  function demander(){ if (!attente) { attente = true; requestAnimationFrame(maj); } }
  addEventListener("scroll", demander, {passive:true});
  addEventListener("resize", demander);
  maj();
})();

// Formulaires (devis et candidature) : une question après l'autre
(function(){
  var DEVIS = [
    {q:"Quel service vous intéresse ?", c:["select[name=service]", ".demarches-bureau"]},
    {q:"Dites-nous en quelques mots ce dont vous avez besoin.", aide:"Facultatif, mais cela nous aide à préparer notre appel.", c:["textarea[name=message]"]},
    {q:"Quand souhaitez-vous que l’on passe ?", aide:"Facultatif : nous en reparlerons au téléphone.", c:["input[name=date]", "input[name=heure]", ".large-urgence"], duo:true},
    {q:"Comment vous appelez-vous ?", c:["input[name=nom]"]},
    {q:"Où pouvons-nous vous joindre ?", c:["input[name=tel]", "input[name=email]"], duo:true},
    {q:"Dans quelle commune habitez-vous ?", c:["input[name=commune]"]},
    {q:"C’est presque fini.", aide:"Relisez si besoin, puis envoyez : nous vous rappelons rapidement.", c:[".verif", ".consentement:not(.large-urgence)", ".erreur-rgpd"]}
  ];
  var CANDIDATURE = [
    {q:"Quelle est votre situation ?", c:["select[name=statut]"]},
    {q:"Quel emploi recherchez-vous ?", c:["input[name=temps]", "input[name=debut]"], duo:true},
    {q:"Quels métiers vous intéressent ?", aide:"Plusieurs choix possibles.", c:["[data-groupe=metiers]"]},
    {q:"Parlez-nous de votre entreprise.", aide:"La déclaration SAP est indispensable avant une première mission. Si vous ne l’avez pas encore, la démarche est gratuite et se fait en ligne.", c:["input[name=entreprise]", "input[name=siret]", "select[name=sap]", "input[name=sap_numero]", "input[name=sap_activites]", "input[name=rcpro]", "input[name=tva]"], duo:true},
    {q:"Quels sont vos tarifs ?", aide:"C’est vous qui les fixez. Indiquez votre prix hors taxes pour une heure.", c:["input[name=tarif_menage]", "input[name=tarif_repassage]", "input[name=tarif_grandmenage]", "input[name=tarif_garde]", "input[name=tarif_scolaire]", "input[name=tarif_admin]", "input[name=tarif_info]", "input[name=tarif_jardin]", "input[name=tarif_bricolage]", "input[name=majoration]", "input[name=deplacement]"], duo:true},
    {q:"Quelques questions sur votre expérience.", c:[".questionnaire"], sous:".questionnaire:not([hidden]) .question"},
    {q:"Quand êtes-vous disponible ?", c:["input[name=dispos]", "input[name=heures]", "input[name=vehicule]"], duo:true},
    {q:"Où pouvez-vous intervenir ?", c:["[data-groupe=zones]"]},
    {q:"Comment vous appelez-vous ?", c:["input[name=prenom]", "input[name=nom]"], duo:true},
    {q:"Comment pouvons-nous vous joindre ?", c:["input[name=tel]", "input[name=email]"], duo:true},
    {q:"Où habitez-vous ?", c:["input[name=adresse]", "input[name=cp]", "input[name=commune]"], duo:true},
    {q:"Un mot sur vous ?", c:["input[name=references]", ".mode-serveur", "textarea[name=experience]"], duo:true},
    {q:"C’est presque fini.", aide:"Relisez si besoin, puis envoyez votre candidature.", c:[".verif", ".consentement", ".erreur-rgpd"]}
  ];
  function message(ctrl){
    if (ctrl.required && !ctrl.value.trim()) return "Ce champ est nécessaire.";
    if (ctrl.type === "email" && ctrl.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ctrl.value)) return "Vérifiez l’adresse e-mail.";
    if (ctrl.name === "tel" && ctrl.value.replace(/\D/g,"").length < 9) return "Indiquez un numéro complet.";
    if (ctrl.name === "cp" && !/^\d{5}$/.test(ctrl.value.trim())) return "Indiquez un code postal à 5 chiffres.";
    if (ctrl.name === "siret" && ctrl.value.trim() && ctrl.value.replace(/\D/g,"").length !== 14) return "Un numéro SIRET compte 14 chiffres.";
    if (/^tarif_/.test(ctrl.name) && ctrl.value.trim() && !/^\d{1,3}([.,]\d{1,2})?$/.test(ctrl.value.trim())) return "Indiquez un montant, par exemple 18 ou 18,50.";
    return "";
  }
  function verifierEtape(bloc){
    var premier = null;
    function dire(el, msg, err){ if (err) err.textContent = msg; if (msg && !premier) premier = el; }
    bloc.querySelectorAll(".champ").forEach(function(c){
      if (c.closest("[hidden]") || c.classList.contains("questionnaire")) return;
      var err = c.querySelector(":scope > .erreur");
      if (c.tagName === "FIELDSET") {
        if (!err) return;
        var vide = !c.querySelector("input:checked"), m = "";
        if (vide && c.querySelector("[data-groupe=metiers]")) m = "Choisissez au moins un métier.";
        if (vide && c.querySelector("[data-groupe=zones]")) m = "Choisissez au moins une zone.";
        var oblig = c.querySelector("[data-obligatoire]");
        if (vide && oblig) m = oblig.dataset.obligatoire;
        var veh = c.querySelector("input[name=vehicule]:checked"), f = c.closest("form");
        if (veh && veh.value !== "Permis et véhicule" && f.querySelector('input[name=metiers][value="Soutien scolaire"]').checked) m = "Le soutien scolaire demande d’être véhiculé pour se rendre chez les familles.";
        dire(c.querySelector("input"), m, err); return;
      }
      var ctrl = c.querySelector("input,select,textarea");
      if (!ctrl || !err || ctrl.name === "captcha" || ctrl.type === "file") return;
      var m2 = message(ctrl); ctrl.setAttribute("aria-invalid", m2 ? "true" : "false"); dire(ctrl, m2, err);
    });
    bloc.querySelectorAll(".questionnaire:not([hidden]) .choix").forEach(function(g){
      var err = g.nextElementSibling, coche = g.querySelectorAll("input:checked"), m = "";
      if (g.dataset.requis && !coche.length) m = "Merci de répondre à cette question.";
      else if (g.dataset.ok && coche.length && g.dataset.ok.split("|").indexOf(coche[0].value) === -1) m = g.dataset.msg;
      dire(g.querySelector("input"), m, err && err.classList.contains("erreur") ? err : null);
    });
    if (premier) { premier.focus(); return false; }
    return true;
  }
  function construire(form, ETAPES){
    var champs = form.querySelector(".champs"), bouton = form.querySelector("button[type=submit]");
    if (!champs || !bouton) return;
    var prog = document.createElement("div");
    prog.className = "etapes-prog";
    prog.innerHTML = '<span class="etapes-num"></span><span class="barre"><i></i></span>';
    form.insertBefore(prog, champs);
    champs.classList.add("en-etapes");
    var blocs = ETAPES.map(function(def, i){
      var et = document.createElement("div");
      et.className = "etape" + (def.duo ? " etape-duo" : "");
      et.setAttribute("role", "group");
      var h = document.createElement("p"); h.className = "etape-q"; h.textContent = def.q; h.id = "q" + i + "-" + Math.random().toString(36).slice(2,7);
      et.setAttribute("aria-labelledby", h.id); et.appendChild(h);
      if (def.aide) { var a = document.createElement("p"); a.className = "etape-aide"; a.textContent = def.aide; et.appendChild(a); }
      var n = 0;
      def.c.forEach(function(sel){
        form.querySelectorAll(sel).forEach(function(el, k){
          if (k && !el.matches(".questionnaire")) return;
          var bloc = el.matches(".champ, .verif, .consentement, .erreur-rgpd, .questionnaire, fieldset") ? el : (el.closest(".champ") || el);
          if (et.contains(bloc)) return;
          et.appendChild(bloc); if (bloc.classList.contains("champ")) n++;
        });
      });
      if (n === 1 && !def.duo) et.classList.add("etape-solo");
      var nav = document.createElement("div"); nav.className = "etape-nav";
      if (i > 0) { var r = document.createElement("button"); r.type = "button"; r.className = "etape-retour"; r.textContent = "← Retour"; r.addEventListener("click", retour); nav.appendChild(r); }
      else nav.appendChild(document.createElement("span"));
      if (i < ETAPES.length - 1) { var s = document.createElement("button"); s.type = "button"; s.className = "btn btn-fonce etape-suite"; s.textContent = "Continuer"; s.addEventListener("click", suivant); nav.appendChild(s); }
      else nav.appendChild(bouton);
      et.appendChild(nav);
      champs.appendChild(et);
      return et;
    });
    // une étape sans rien à remplir (ex. questionnaires si aucun métier) est sautée
    function vide(k){ var b = blocs[k]; return !b.querySelector(".champ:not([hidden]):not(.questionnaire), .questionnaire:not([hidden]), .verif, .consentement"); }
    function precedente(i){ var k = i - 1; while (k > 0 && vide(k)) k--; return k; }
    var actuelle = 0, sousIdx = 0;
    // Étape à sous-questions (questionnaires métier) : une question à la fois
    function sousItems(k){ var d = ETAPES[k]; return d && d.sous ? Array.prototype.slice.call(blocs[k].querySelectorAll(d.sous)) : []; }
    function afficherSous(){
      var items = sousItems(actuelle); if (!items.length) return;
      var cour = items[sousIdx];
      blocs[actuelle].querySelectorAll(".question").forEach(function(q){ q.classList.toggle("q-cachee", q !== cour); });
      blocs[actuelle].querySelectorAll(".questionnaire").forEach(function(qz){ qz.classList.toggle("q-cachee", !qz.contains(cour)); });
      cour.classList.remove("sous-vient"); void cour.offsetWidth; cour.classList.add("sous-vient");
      var info = blocs[actuelle].querySelector(".etape-aide-sous");
      if (!info) { info = document.createElement("p"); info.className = "etape-aide etape-aide-sous"; blocs[actuelle].insertBefore(info, blocs[actuelle].querySelector(".questionnaire")); }
      info.textContent = "Question " + (sousIdx + 1) + " sur " + items.length;
    }
    function aller(i, sansFocus, finSous){
      actuelle = i;
      blocs.forEach(function(b, k){ b.classList.toggle("active", k === i); b.hidden = k !== i; });
      prog.querySelector(".etapes-num").textContent = (form.classList.contains("candidature") ? "Étape " : "Question ") + (i + 1) + " sur " + blocs.length;
      prog.style.setProperty("--p", Math.round((i + 1) / blocs.length * 100) + "%");
      var items = sousItems(i); sousIdx = finSous && items.length ? items.length - 1 : 0; afficherSous();
      if (sansFocus) return;
      var r = form.getBoundingClientRect();
      if (r.top < 70 || r.top > innerHeight * .6) form.scrollIntoView({behavior:"smooth", block:"start"});
      var cible = blocs[i].querySelector("input:not([type=checkbox]):not([type=radio]):not([tabindex='-1']),select,textarea") || blocs[i].querySelector("input,button");
      if (cible) setTimeout(function(){ cible.focus({preventScroll:true}); }, 60);
    }
    function suivant(){
      var items = sousItems(actuelle);
      if (items.length) {
        var g = items[sousIdx].querySelector(".choix"), err = g && g.nextElementSibling, coche = g ? g.querySelectorAll("input:checked") : [], m = "";
        if (g && g.dataset.requis && !coche.length) m = "Merci de répondre à cette question.";
        else if (g && g.dataset.ok && coche.length && g.dataset.ok.split("|").indexOf(coche[0].value) === -1) m = g.dataset.msg;
        if (err && err.classList.contains("erreur")) err.textContent = m;
        if (m) return;
        if (sousIdx < items.length - 1) { sousIdx++; afficherSous(); var c = items[sousIdx].querySelector("input"); if (c) c.focus({preventScroll:true}); return; }
      } else if (!verifierEtape(blocs[actuelle])) return;
      var k = actuelle + 1; while (k < blocs.length - 1 && vide(k)) k++;
      aller(k);
    }
    function retour(){
      if (sousItems(actuelle).length && sousIdx > 0) { sousIdx--; afficherSous(); return; }
      aller(precedente(actuelle), false, true);
    }
    form.addEventListener("input", function(e){
      var c = e.target.closest(".champ:not(.questionnaire)"), err = c && c.querySelector(":scope > .erreur");
      if (err && err.textContent) { err.textContent = ""; e.target.removeAttribute("aria-invalid"); }
    });
    form.addEventListener("keydown", function(e){
      if (e.key !== "Enter" || e.target.tagName === "TEXTAREA" || e.target.tagName === "BUTTON") return;
      if (actuelle < blocs.length - 1) { e.preventDefault(); suivant(); }
    });
    // Après l'envoi : si une erreur reste sur une question précédente, on y revient
    form.addEventListener("submit", function(){
      setTimeout(function(){
        var k = blocs.findIndex(function(b){ return Array.prototype.some.call(b.querySelectorAll(".erreur"), function(e){ return e.textContent.trim(); }); });
        if (k >= 0 && k !== actuelle) aller(k);
        var items = sousItems(actuelle), j = items.findIndex(function(q){ var e = q.querySelector(".erreur"); return e && e.textContent.trim(); });
        if (j >= 0) { sousIdx = j; afficherSous(); }
      }, 0);
    });
    form.addEventListener("reset", function(){ setTimeout(function(){ aller(0, true); }, 0); });
    aller(0, true);
  }
  document.querySelectorAll("form.demande").forEach(function(f){ construire(f, DEVIS); });
  document.querySelectorAll("form.candidature").forEach(function(f){
    // Les questions sur l'entreprise et les tarifs ne concernent que les indépendant(e)s
    var statut = f.querySelector("select[name=statut]"), sap = f.querySelector("select[name=sap]");
    var majAffichage = function(){
      var salarie = /salarié/.test(statut.value), creation = /crée/.test(statut.value), deux = /deux/.test(statut.value);
      var coches = Array.prototype.map.call(f.querySelectorAll("input[name=metiers]:checked"), function(x){ return x.value; });
      f.querySelectorAll("[data-emploi]").forEach(function(c){ c.hidden = !(salarie || deux); });
      f.querySelectorAll("[data-independant]").forEach(function(c){
        c.hidden = salarie
          || (c.hasAttribute("data-installe") && deux)
          || (c.hasAttribute("data-siret") && creation)
          || (c.hasAttribute("data-sap-oui") && sap.value !== "Oui")
          || (c.hasAttribute("data-tarif") && coches.indexOf(c.dataset.tarif) === -1);
      });
      // « Les deux » : la personne n'a pas forcément d'entreprise, SIRET et tarifs restent facultatifs
      f.querySelectorAll("[data-siret] input, [data-tarif] input").forEach(function(x){ x.required = !deux; });
      f.querySelectorAll("[data-deux]").forEach(function(x){ x.hidden = !deux; });
    };
    f.addEventListener("change", majAffichage);
    f.addEventListener("reset", function(){ setTimeout(majAffichage, 0); });
    majAffichage();
    construire(f, CANDIDATURE);
  });
})();
