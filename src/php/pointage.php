<?php
/* ================================================================
   PJC — terminal de pointage (police / gendarmerie) — EX-TER-01→07
   ================================================================ */
require __DIR__ . '/includes/bootstrap.php';
require __DIR__ . '/includes/layout.php';
require_login('agent', 'admin');

$pers = db()->query("SELECT * FROM personnes ORDER BY nom")->fetchAll();
foreach ($pers as &$p) {
    $p['obligations'] = explode('|', $p['obligations']);
    $p['_statut'] = statut_mesure($p);
    $last = dernier_pointage((int) $p['id']);
    $p['_dernier'] = $last ? fmt_datetime($last['date_iso']) : null;
}
unset($p);

$lieux = db()->query("SELECT nom FROM sites WHERE actif = 1 ORDER BY nom")->fetchAll(PDO::FETCH_COLUMN);
$pendingCount = (int) db()->query("SELECT COUNT(*) FROM pointages WHERE statut = 'À sceller'")->fetchColumn();
$agentNom = current_user();

pjc_head('Terminal de pointage', 'pointage');
?>

<div class="card-h" style="background:#fff;border:1px solid var(--line);margin-bottom:18px">
  <h2><em>01</em>Terminal de pointage — <?= h($agentNom) ?></h2>
  <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
    <span class="file-note" id="file-note" <?= $pendingCount === 0 ? 'hidden' : '' ?>>⏳ File dégradée : <b id="pending-count"><?= $pendingCount ?></b> à sceller</span>
    <button class="btn btn-ghost btn-sm" id="btn-resync" <?= $pendingCount === 0 ? 'hidden' : '' ?> type="button">Resynchroniser & sceller</button>
    <button class="degrade" id="btn-degrade" type="button" title="EX-TER-07 — mode dégradé">⚡ Réseau service : <b id="net-state">EN LIGNE</b></button>
  </div>
</div>

<div class="steps no-print">
  <div class="step on" data-s="1"><b>1</b>Fiche</div>
  <div class="step" data-s="2"><b>2</b>Code OTP</div>
  <div class="step" data-s="3"><b>3</b>Signature</div>
  <div class="step" data-s="4"><b>4</b>Récépissé</div>
</div>

<div class="term-grid">
  <!-- ------------------------- recherche ------------------------- -->
  <div>
    <div class="card">
      <div class="card-h"><h2><em>⇢</em>Recherche (EX-TER-01)</h2></div>
      <div class="card-b">
        <label class="lbl" for="q">Nom, date de naissance ou n° de dossier</label>
        <input class="input" id="q" type="search" placeholder="Ex. : BENALI, 1991, CJ-2025…" autocomplete="off">
        <div id="results" style="margin-top:12px"></div>
      </div>
    </div>
    <div class="card">
      <div class="card-b sub" style="padding:14px 18px;line-height:1.6">
        Parcours type : présentation → identité → contrôle des obligations → OTP (SMS/mail) → signature → scellement horodaté → récépissé. Code à 6 chiffres, validité 5 min, 3 essais (EX-TER-04).
      </div>
    </div>
  </div>

  <!-- --------------------------- flux ---------------------------- -->
  <div>
    <div id="empty-pane" class="card">
      <div class="card-b" style="text-align:center;padding:60px 20px;color:rgba(12,23,35,.45)">
        <div style="font-size:34px">⚖</div>
        <p style="font-family:var(--font-d);font-weight:800;text-transform:uppercase;color:var(--navy);margin:10px 0 4px">Sélectionnez une personne</p>
        <p style="font-size:13px;margin:0">La fiche de contrôle judiciaire, les obligations et le statut de la mesure s'afficheront ici avant tout envoi de code.</p>
      </div>
    </div>

    <!-- étape 1 : fiche -->
    <div id="pane-1" class="pane card" hidden>
      <div class="card-h"><h2><em>01</em>Fiche de mesure — <span id="f-name"></span></h2><span class="chip" id="f-statut"></span></div>
      <div class="card-b">
        <p class="mono sub" id="f-meta" style="margin:0 0 12px"></p>
        <p class="lbl">Obligations en vigueur (EX-TER-02)</p>
        <ul class="obl-list" id="f-oblig"></ul>
        <p class="sub" id="f-dernier" style="margin:12px 0 4px"></p>
        <p class="sub" id="f-detail" style="margin:0 0 14px"></p>

        <p class="lbl">Canal de vérification — au choix de la personne (EX-TER-03)</p>
        <div class="canal-box">
          <button type="button" class="canal-opt on" data-canal="SMS"><b>📟 SMS</b><small id="c-tel"></small></button>
          <button type="button" class="canal-opt" data-canal="MAIL"><b>✉ E-mail</b><small id="c-mail"></small></button>
        </div>

        <label class="lbl" for="f-lieu">Lieu du pointage</label>
        <select class="input" id="f-lieu">
          <?php foreach ($lieux as $l): ?><option><?= h($l) ?></option><?php endforeach; ?>
        </select>

        <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap">
          <button class="btn btn-red" id="btn-send" type="button">Envoyer le code de vérification →</button>
          <button class="btn btn-ghost" id="btn-capture" type="button" hidden>⚡ Capturer en mode dégradé (EX-TER-07)</button>
        </div>
      </div>
    </div>

    <!-- étape 2 : OTP -->
    <div id="pane-2" class="pane card" hidden>
      <div class="card-h"><h2><em>02</em>Vérification du code OTP</h2><span class="chip royal" id="otp-canal"></span></div>
      <div class="card-b">
        <p style="margin:0 0 6px;font-size:14px">Un code à 6 chiffres a été envoyé à <b id="otp-dest" class="mono"></b>.</p>
        <p class="sub" id="otp-exp" style="margin:0 0 14px">Expire dans 05:00</p>
        <label class="lbl" for="otp-in">Code reçu par la personne</label>
        <input class="input otp-in" id="otp-in" maxlength="6" inputmode="numeric" autocomplete="off">
        <p id="otp-err" style="color:var(--danger);font-size:13px;min-height:18px;margin:8px 0 0"></p>
        <div id="otp-demo" class="otp-demo" hidden>
          <p>Passerelle <span id="otp-demo-canal">SMS</span> simulée — démonstration (aucun envoi réel)</p>
          <code id="otp-code">······</code>
        </div>
        <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">
          <button class="btn btn-red" id="btn-verify" type="button">Valider le code</button>
          <button class="btn btn-ghost" id="btn-resend" type="button">Renvoyer un code</button>
          <button class="btn btn-ghost" id="btn-back1" type="button">← Fiche</button>
        </div>
        <p class="sub" style="margin:12px 0 0">3 essais maximum · validité 5 minutes · le code n'est jamais journalisé (conservation 24 h).</p>
      </div>
    </div>

    <!-- étape 3 : signature -->
    <div id="pane-3" class="pane card" hidden>
      <div class="card-h"><h2><em>03</em>Signature de la personne (EX-TER-05)</h2><span class="chip ok" id="sig-ok-chip">OTP confirmé</span></div>
      <div class="card-b">
        <canvas id="sig-canvas"></canvas>
        <div class="pad-tools">
          <span>Tracer à la souris ou au doigt</span>
          <button class="btn btn-ghost btn-sm" id="btn-clear" type="button">Effacer</button>
        </div>
        <label style="display:flex;gap:10px;align-items:center;margin:14px 0;font-size:13.5px;cursor:pointer">
          <input type="checkbox" id="agree" style="width:18px;height:18px"> Je reconnais l'exactitude des informations et signe le présent pointage.
        </label>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-red" id="btn-seal" type="button" disabled>⚖ Sceller le pointage — horodatage + empreinte SHA-256</button>
          <button class="btn btn-ghost" id="btn-back2" type="button">← Retour</button>
        </div>
      </div>
    </div>

    <!-- étape 4 : récépissé -->
    <div id="pane-4" class="pane" hidden>
      <div class="receipt print-zone" id="receipt">
        <div class="receipt-head">
          <div>
            <div style="font-family:var(--font-d);font-weight:900;font-size:20px;text-transform:uppercase;color:var(--navy)">Récépissé de pointage</div>
            <div class="sub">Contrôle judiciaire — art. 138 CPP</div>
          </div>
          <span class="stamp" id="r-stamp">Enregistré</span>
        </div>
        <div class="detail-grid" style="margin-top:14px">
          <div>
            <dt>Référence</dt><dd id="r-ref"></dd>
            <dt>Personne contrôlée</dt><dd id="r-pers"></dd>
            <dt>Dossier</dt><dd id="r-dossier"></dd>
            <dt>Date & heure légales</dt><dd id="r-date"></dd>
          </div>
          <div>
            <dt>Agent vérificateur</dt><dd id="r-agent"></dd>
            <dt>Lieu</dt><dd id="r-lieu"></dd>
            <dt>Canal de vérification</dt><dd id="r-canal"></dd>
            <dt>Signature</dt>
            <div class="sig-img" style="margin-top:6px"><img id="r-sig" alt="Signature"></div>
          </div>
        </div>
        <dt>Empreinte SHA-256 du scellement</dt>
        <div class="hashbox" id="r-hash"></div>
        <p class="sub" style="margin:14px 0 0">Document scellé et horodaté — vérifiable auprès du greffe du JLD. Toute falsification est punie par la loi.</p>
      </div>
      <div class="no-print" style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
        <button class="btn" id="btn-print" type="button">🖨 Imprimer le récépissé</button>
        <button class="btn btn-ghost" id="btn-new" type="button">Nouveau pointage</button>
      </div>
    </div>
  </div>
</div>

<script>
(function () {
  "use strict";
  var PERSONNES = <?= json_encode($pers, JSON_UNESCAPED_UNICODE) ?>;
  var AGENT = <?= json_encode($agentNom) ?>;
  var degraded = false, current = null, canal = "SMS", otpTimer = null, sigData = "", hasInk = false, otpDegraded = false;

  function $(id) { return document.getElementById(id); }
  function toast(msg) {
    var d = document.createElement("div");
    d.className = "flash ok fadeup";
    d.style.cssText = "position:fixed;bottom:20px;right:20px;z-index:99;max-width:340px;box-shadow:0 10px 30px rgba(12,23,35,.3)";
    d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 4000);
  }
  function api(action, body) {
    return fetch("api.php?action=" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.json(); });
  }
  function maskTel(t) { var d = t.replace(/\D/g, ""); return d.slice(0, 2) + " •• •• •• " + d.slice(-2); }
  function maskMail(e) { var a = e.split("@"); return a[0].slice(0, 2) + "•••••@" + a[1]; }

  /* ------------------------------ étapes ------------------------------ */
  function gotoStep(n) {
    document.querySelectorAll(".step").forEach(function (s) {
      var k = +s.getAttribute("data-s");
      s.classList.toggle("on", k === n);
      s.classList.toggle("done", k < n);
    });
    for (var i = 1; i <= 4; i++) { var p = $("pane-" + i); if (p) p.hidden = (i !== n); }
    $("empty-pane").hidden = true;
  }

  /* ----------------------------- recherche ---------------------------- */
  function renderResults(q) {
    q = (q || "").trim().toLowerCase();
    var box = $("results");
    box.innerHTML = "";
    var list = PERSONNES.filter(function (p) {
      if (!q) return true;
      return (p.nom + " " + p.prenom + " " + p.dossier + " " + p.naissance).toLowerCase().indexOf(q) !== -1;
    });
    if (!list.length) { box.innerHTML = '<p class="sub">Aucune mesure ne correspond.</p>'; return; }
    list.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "res-row" + (current && current.id === p.id ? " on" : "");
      b.innerHTML = '<span class="avatar">' + p.prenom[0] + p.nom[0] + '</span>' +
        '<span style="flex:1"><b style="font-family:var(--font-d);color:var(--navy)">' + p.nom + " " + p.prenom + '</b><br>' +
        '<span class="sub">' + p.dossier + " · " + p.freq_label + '</span></span>' +
        '<span class="chip ' + p._statut[1] + '">' + p._statut[0] + "</span>";
      b.onclick = function () { select(p); };
      box.appendChild(b);
    });
  }
  $("q").addEventListener("input", function () { renderResults(this.value); });
  renderResults("");

  function select(p) {
    current = p;
    renderResults($("q").value);
    $("f-name").textContent = p.nom + " " + p.prenom;
    $("f-meta").textContent = p.dossier + " · né(e) le " + p.naissance + " · " + p.juge;
    var st = $("f-statut");
    st.className = "chip " + p._statut[1];
    st.textContent = p._statut[0];
    $("f-oblig").innerHTML = p.obligations.map(function (o) { return "<li>" + o + "</li>"; }).join("");
    $("f-dernier").textContent = "Cadence : " + p.freq_label + (p._dernier ? " — dernier pointage : " + p._dernier : " — aucun pointage enregistré.");
    $("f-detail").textContent = p._statut[2];
    $("c-tel").textContent = maskTel(p.tel);
    $("c-mail").textContent = maskMail(p.email);
    gotoStep(1);
    syncDegradeUI();
  }

  /* --------------------------- mode dégradé --------------------------- */
  $("btn-degrade").onclick = function () {
    degraded = !degraded;
    this.classList.toggle("on", degraded);
    $("net-state").textContent = degraded ? "HORS LIGNE" : "EN LIGNE";
    syncDegradeUI();
    toast(degraded ? "Mode dégradé activé — les pointages seront capturés « À sceller » (EX-TER-07)." : "Réseau service rétabli.");
  };
  function syncDegradeUI() {
    if (!current) return;
    $("btn-capture").hidden = !degraded;
    $("btn-send").disabled = degraded;
  }
  $("btn-capture").onclick = function () { otpDegraded = true; gotoStep(3); prepSignature(); };

  /* ------------------------------ canal ------------------------------- */
  document.querySelectorAll(".canal-opt").forEach(function (b) {
    b.onclick = function () {
      document.querySelectorAll(".canal-opt").forEach(function (x) { x.classList.remove("on"); });
      b.classList.add("on");
      canal = b.getAttribute("data-canal");
    };
  });

  /* ---------------------------- envoi OTP ----------------------------- */
  $("btn-send").onclick = function () { sendOtp(); };
  function sendOtp() {
    $("btn-send").disabled = true;
    api("send_otp", { personne_id: current.id, canal: canal }).then(function (r) {
      $("btn-send").disabled = degraded;
      if (!r.ok) { toast(r.msg); return; }
      $("otp-canal").textContent = r.canal;
      $("otp-dest").textContent = r.dest;
      $("otp-demo-canal").textContent = r.canal;
      $("otp-code").textContent = r.demo_code;
      $("otp-demo").hidden = false;
      $("otp-in").value = "";
      $("otp-err").textContent = "";
      gotoStep(2);
      startCountdown(r.expires_at);
    });
  }
  function startCountdown(expires) {
    if (otpTimer) clearInterval(otpTimer);
    var end = new Date(expires.replace(" ", "T")).getTime();
    otpTimer = setInterval(function () {
      var s = Math.max(0, Math.floor((end - Date.now()) / 1000));
      $("otp-exp").textContent = s > 0 ? ("Expire dans " + String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0")) : "Code expiré — renvoyez un code.";
      if (s === 0) clearInterval(otpTimer);
    }, 500);
  }
  $("btn-resend").onclick = function () { sendOtp(); };
  $("btn-back1").onclick = function () { gotoStep(1); };

  /* --------------------------- vérification --------------------------- */
  function verify() {
    var code = $("otp-in").value.trim();
    if (code.length !== 6) { $("otp-err").textContent = "Saisissez les 6 chiffres reçus."; return; }
    api("verify_otp", { personne_id: current.id, code: code }).then(function (r) {
      if (r.ok) {
        if (otpTimer) clearInterval(otpTimer);
        otpDegraded = false;
        gotoStep(3);
        prepSignature();
        return;
      }
      $("otp-err").textContent = r.msg;
      $("otp-in").classList.remove("shake");
      void $("otp-in").offsetWidth;
      $("otp-in").classList.add("shake");
      if (r.expired || r.burned) { $("otp-demo").hidden = true; }
    });
  }
  $("btn-verify").onclick = verify;
  $("otp-in").addEventListener("keydown", function (e) { if (e.key === "Enter") verify(); });

  /* ----------------------------- signature ---------------------------- */
  var canvas = $("sig-canvas"), ctx = null, drawing = false;
  function prepSignature() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = 720 * dpr; canvas.height = 240 * dpr;
    ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.8; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#123757";
    hasInk = false; sigData = ""; $("agree").checked = false; refreshSeal();
  }
  function pos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * 720, y: (e.clientY - r.top) / r.height * 240 };
  }
  canvas.addEventListener("pointerdown", function (e) {
    drawing = true; canvas.setPointerCapture(e.pointerId);
    var p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 0.01, p.y + 0.01); ctx.stroke();
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!drawing) return; var p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke();
  });
  function up() {
    if (!drawing) return;
    drawing = false; hasInk = true; sigData = canvas.toDataURL("image/png"); refreshSeal();
  }
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointerleave", up);
  $("btn-clear").onclick = function () {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore();
    hasInk = false; sigData = ""; refreshSeal();
  };
  $("agree").onchange = refreshSeal;
  function refreshSeal() { $("btn-seal").disabled = !(hasInk && $("agree").checked); }
  $("btn-back2").onclick = function () { gotoStep(otpDegraded ? 1 : 2); };

  /* ------------------------------ scellement --------------------------- */
  $("btn-seal").onclick = function () {
    var body = {
      personne_id: current.id, canal: canal, signature: sigData,
      lieu: $("f-lieu").value, agent: AGENT, hors_ligne: otpDegraded ? 1 : 0
    };
    $("btn-seal").disabled = true;
    api("save_pointage", body).then(function (r) {
      if (!r.ok) { toast(r.msg); $("btn-seal").disabled = false; return; }
      var rec = r.rec;
      $("r-ref").textContent = rec.ref;
      $("r-pers").textContent = current.nom + " " + current.prenom;
      $("r-dossier").textContent = current.dossier;
      $("r-date").textContent = rec.date_iso.replace("T", " ").replace(" ", " · ");
      $("r-agent").textContent = rec.agent;
      $("r-lieu").textContent = rec.lieu;
      $("r-canal").textContent = otpDegraded ? "— (capture dégradée, sans OTP)" : rec.canal + " — OTP confirmé";
      $("r-sig").src = sigData;
      $("r-hash").textContent = rec.hash;
      var stamp = $("r-stamp");
      if (rec.statut === "Validé") { stamp.textContent = "Enregistré"; stamp.style.borderColor = stamp.style.color = "var(--ok)"; }
      else { stamp.textContent = "À sceller"; stamp.style.borderColor = stamp.style.color = "var(--warn)"; }
      stamp.style.animation = "none"; void stamp.offsetWidth; stamp.style.animation = "";
      gotoStep(4);
      if (rec.statut !== "Validé") {
        $("pending-count").textContent = (+$("pending-count").textContent || 0) + 1;
        $("file-note").hidden = false; $("btn-resync").hidden = false;
      }
      toast(rec.statut === "Validé" ? ("Pointage " + rec.ref + " scellé et horodaté — visible au greffe.") : ("Capture dégradée " + rec.ref + " — en file « À sceller »."));
      current._dernier = rec.date_iso;
      current._statut = ["En règle", "ok", "Pointage enregistré à l'instant."];
      renderResults($("q").value);
    });
  };

  $("btn-print").onclick = function () { window.print(); };
  $("btn-new").onclick = function () {
    current = null;
    for (var i = 1; i <= 4; i++) { $("pane-" + i).hidden = true; }
    $("empty-pane").hidden = false;
    document.querySelectorAll(".step").forEach(function (s) { s.classList.remove("on", "done"); });
    document.querySelector('.step[data-s="1"]').classList.add("on");
    renderResults($("q").value);
  };

  /* --------------------------- resynchronisation ----------------------- */
  $("btn-resync").onclick = function () {
    this.disabled = true;
    api("pending").then(function (r) {
      if (!r.ok || !r.items.length) { toast("Aucune capture en attente."); return; }
      var chain = Promise.resolve();
      r.items.forEach(function (it) {
        chain = chain.then(function () { return api("resync", { id: it.id }); });
      });
      return chain.then(function () {
        $("pending-count").textContent = "0";
        $("file-note").hidden = true;
        $("btn-resync").hidden = true;
        toast(r.items.length + " capture(s) dégradée(s) scellée(s) et synchronisée(s) avec le greffe.");
      });
    }).finally(function () { $("btn-resync").disabled = false; });
  };
})();
</script>
<?php pjc_foot(); ?>
