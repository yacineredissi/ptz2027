(function () {
  const form = document.getElementById("ptz-form");
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Math.round(n).toLocaleString("fr-FR");
  const TOTAL_ANNEES = 25;

  // Champs monétaires : chiffres seuls, espaces des milliers à la saisie
  const parse = (v) => Number(String(v).replace(/[^\d]/g, "")) || 0;
  // Mise en forme à la sortie du champ seulement : réécrire la valeur pendant
  // la frappe perturbe les claviers Android (curseur qui saute, chiffres perdus).
  form.querySelectorAll(".money input").forEach((input) => {
    input.addEventListener("focus", () => {
      const n = parse(input.value);
      input.value = n ? String(n) : "";
    });
    input.addEventListener("blur", () => {
      const n = parse(input.value);
      input.value = n ? n.toLocaleString("fr-FR") : "";
    });
  });

  form.querySelectorAll(".stepper button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = $("personnes");
      const v = Math.min(12, Math.max(1, (Number(input.value) || 1) + Number(btn.dataset.step)));
      input.value = v;
      update();
    });
  });

  let lastKey = "";

  function renderTimeline(r) {
    const bar = $("r-bar");
    const key = `${r.differe}-${r.remboursement}`;
    if (key === lastKey) return;
    lastKey = key;
    bar.innerHTML = "";
    for (let y = 0; y < TOTAL_ANNEES; y++) {
      const i = document.createElement("i");
      if (y < r.differe) i.className = "d";
      else if (y >= r.dureeTotale) i.className = "off";
      i.style.animationDelay = `${y * 14}ms`;
      bar.appendChild(i);
    }
    bar.classList.remove("animate");
    void bar.offsetWidth;
    bar.classList.add("animate");
  }

  function update() {
    const data = new FormData(form);
    const operation = data.get("operation");
    $("field-travaux").hidden = operation !== "ancien_travaux";

    const input = {
      operation,
      zone: data.get("zone"),
      personnes: Number(data.get("personnes")) || 1,
      rfr: parse(data.get("rfr")),
      prix: parse(data.get("prix")),
      travaux: parse(data.get("travaux")),
      autresPrets: parse(data.get("autres")),
      proprietaireRecent: data.get("proprietaire") === "oui",
    };
    const r = window.calculerPTZ(input);
    window.ptzResume = resume(input, r);
    renderGuides(input.operation);

    $("result-ok").hidden = !r.eligible;
    $("result-ko").hidden = r.eligible;

    if (r.eligible) {
      $("r-montant").textContent = fmt(r.montant);
      $("r-sub").textContent = `soit ${Math.round((r.montant / r.coutTotal) * 100)} % de votre projet de ${fmt(r.coutTotal)} €, sans intérêts`;
      $("r-tranche").textContent = `Tranche ${r.tranche} sur 4`;
      $("r-differe").textContent = r.differe ? `${r.differe} ans à 0 €` : "Aucun";
      $("r-mensualite").textContent = `${fmt(r.mensualite)} € pendant ${r.remboursement} ans`;
      $("r-duree").textContent = `${r.dureeTotale} ans`;
      const notes = [];
      if (r.plafonnePar === "plafondOperation")
        notes.push(`Le calcul est limité au plafond de ${fmt(r.assiette)} € pour votre zone et votre foyer.`);
      if (r.plafonnePar === "autresPrets")
        notes.push("Le montant est limité par celui de votre prêt principal.");
      notes.push(`Quotité appliquée : ${Math.round(r.quotite * 100)} %.`);
      $("r-note").textContent = notes.join(" ");
      renderTimeline(r);
    } else {
      $("r-raisons").innerHTML = "";
      r.raisons.forEach((t) => {
        const li = document.createElement("li");
        li.textContent = t;
        $("r-raisons").appendChild(li);
      });
      lastKey = "";
    }

  }

  // Liens vers les guides sous le résultat, selon le type de logement choisi
  const GUIDES = {
    neuf_individuel: ["/guides/ptz-maison-neuve", "PTZ maison neuve"],
    ancien_travaux: ["/guides/ptz-ancien", "PTZ dans l'ancien"],
  };
  let lastGuide = null;
  function renderGuides(operation) {
    const g = GUIDES[operation] || null;
    if (g === lastGuide) return;
    lastGuide = g;
    const p = $("r-guides");
    if (!p) return;
    p.textContent = "Comprendre votre résultat : ";
    const liens = [["/guides/montant-ptz", "montant du PTZ par zone"], ["/guides/plafonds-ptz", "plafonds de revenus"]];
    if (g) liens.unshift(g);
    liens.forEach(([href, txt], i) => {
      if (i) p.appendChild(document.createTextNode(" · "));
      const a = document.createElement("a");
      a.href = href;
      a.textContent = txt;
      p.appendChild(a);
    });
  }

  // Résumé de la simulation, transmis à Calendly (question « Votre projet ») et à Tally
  // (champ caché « simulation ») à l'ouverture de la fenêtre. Minimisation des données :
  // jamais de revenu ni de montant personnel autre que le coût du projet et le PTZ estimé.
  function resume(input, r) {
    const types = {
      neuf_collectif: "Appartement neuf",
      neuf_individuel: "Maison neuve",
      ancien_travaux: "Ancien avec travaux",
      social: "Accession sociale",
    };
    const cp = (document.getElementById("cp") || {}).value || "";
    const lignes = [
      "Simulation ptz2027.fr",
      `Logement : ${types[input.operation]}, zone ${input.zone}${cp.length === 5 ? ` (${cp})` : ""}`,
      `Coût du projet : ${fmt(r.coutTotal)} €` + (input.travaux && input.operation === "ancien_travaux" ? ` dont ${fmt(input.travaux)} € de travaux` : ""),
      `Foyer : ${input.personnes} personne(s)`,
      r.eligible
        ? `PTZ estimé : ${fmt(r.montant)} € (tranche ${r.tranche}, différé ${r.differe} ans, puis ${fmt(r.mensualite)} €/mois pendant ${r.remboursement} ans)`
        : "PTZ : non éligible selon le simulateur",
    ];
    if (input.proprietaireRecent) lignes.push("Propriétaire de sa résidence principale ces 2 dernières années");
    return lignes.join("\n");
  }

  form.addEventListener("input", update);
  form.addEventListener("change", update);
  update();
})();
