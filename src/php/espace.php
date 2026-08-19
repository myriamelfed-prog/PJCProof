<?php
/* ================================================================
   PJC — espace supervisé — EX-PPS-01→03
   ================================================================ */
require __DIR__ . '/includes/bootstrap.php';
require __DIR__ . '/includes/layout.php';
require_login('supervise');

$db  = db();
$pid = (int) ($_SESSION['personne_id'] ?? 0);
$st  = $db->prepare("SELECT * FROM personnes WHERE id = ?");
$st->execute([$pid]);
$p = $st->fetch();
if ($p === false) { session_destroy(); header('Location: index.php'); exit; }
$p['obligations'] = explode('|', $p['obligations']);

[$label, $tone, $detailStatut] = statut_mesure($p);
$nextTs = prochain_pointage($p);
$hist = $db->prepare("SELECT * FROM pointages WHERE personne_id = ? ORDER BY date_iso DESC");
$hist->execute([$pid]);
$histRows = $hist->fetchAll();
$last = $histRows[0] ?? null;

/* ------------------------- calendrier mensuel ------------------------- */
$y = (int) ($_GET['y'] ?? date('Y'));
$m = (int) ($_GET['m'] ?? date('n'));
if ($m < 1) { $m = 12; $y--; }
if ($m > 12) { $m = 1; $y++; }
$echeances = echeances_mois($p, $y, $m);
$echDays = array_map(fn($t) => (int) date('j', $t), $echeances);

$stM = $db->prepare("SELECT DAY(date_iso) AS d, ref FROM pointages WHERE personne_id = ? AND YEAR(date_iso) = ? AND MONTH(date_iso) = ?");
$stM->execute([$pid, $y, $m]);
$doneDays = [];
foreach ($stM->fetchAll() as $r) { $doneDays[(int) $r['d']] = $r['ref']; }
$daysInMonth = (int) date('t', mktime(0, 0, 0, $m, 1, $y));
$firstDow = ((int) date('N', mktime(0, 0, 0, $m, 1, $y))) - 1; // lundi = 0
$today = new DateTime();

/* -------------------------- attestation ------------------------------- */
$att = null;
if (isset($_GET['att'])) {
    $stA = $db->prepare("SELECT * FROM pointages WHERE id = ? AND personne_id = ?");
    $stA->execute([(int) $_GET['att'], $pid]);
    $att = $stA->fetch();
    if ($att) { audit('ATTESTATION_TELECHARGEE', "{$att['ref']} — attestation consultée par la personne", null, 'supervise'); }
}

$moisNom = ucfirst((new DateTime("{$y}-{$m}-01"))->format('F Y'));
pjc_head('Mon espace', 'espace');
?>

<div class="detail-grid" style="grid-template-columns:1.15fr 1fr;align-items:start">
  <!-- ------------------------- compte à rebours ------------------------ -->
  <div class="navy-panel card">
    <div class="card-h"><h2><em>⏱</em>Prochain pointage</h2><span class="chip <?= h($tone) ?>"><?= h($label) ?></span></div>
    <div class="card-b">
      <p style="margin:0 0 4px;font-family:var(--font-d);font-weight:900;font-size:22px;text-transform:uppercase"><?= h($p['nom']) ?> <?= h($p['prenom']) ?></p>
      <p class="mono" style="color:rgba(255,255,255,.55);font-size:11px;margin:0 0 18px"><?= h($p['dossier']) ?> · <?= h($p['freq_label']) ?></p>
      <p class="lbl" style="color:rgba(255,255,255,.5)">Échéance — <?= h(ucfirst(date('l j F Y', $nextTs))) ?>, avant 18h00</p>
      <div class="big-count" id="count">
        <div><b id="cd-d">–</b><small>jours</small></div>
        <div><b id="cd-h">–</b><small>heures</small></div>
        <div><b id="cd-m">–</b><small>minutes</small></div>
        <div><b id="cd-s" style="color:var(--flagred)">–</b><small>secondes</small></div>
      </div>
      <p style="color:rgba(255,255,255,.65);font-size:12.5px;line-height:1.6;margin:16px 0 0">
        Présentez-vous muni(e) d'une pièce d'identité. Un code de vérification vous sera envoyé par
        <b style="color:#fff">SMS ou e-mail</b> sur le contact du dossier : <span class="mono" style="color:rgba(255,255,255,.85)"><?= h($p['tel']) ?></span>.
      </p>
      <?php if ($last): ?>
        <p class="mono" style="color:rgba(255,255,255,.5);font-size:11px;border-top:1px solid rgba(255,255,255,.15);padding-top:12px;margin:14px 0 0">
          Dernier pointage : <?= h(fmt_datetime($last['date_iso'])) ?> — <?= h($last['lieu']) ?> · <?= h($last['ref']) ?>
        </p>
      <?php endif; ?>
    </div>
  </div>

  <div>
    <div class="card">
      <div class="card-h"><h2><em>§</em>Obligations de l'ordonnance</h2></div>
      <div class="card-b" style="padding:6px 18px">
        <ul class="obl-list"><?php foreach ($p['obligations'] as $o): ?><li><?= h($o) ?></li><?php endforeach; ?></ul>
      </div>
    </div>
    <div class="card" style="border-left:4px solid var(--warn)">
      <div class="card-b">
        <p class="lbl" style="color:var(--warn)">Rappel automatique J-1 (EX-PPS-02)</p>
        <p style="font-size:13px;color:rgba(12,23,35,.75);margin:0 0 12px">Choisissez le canal de votre rappel, programmé la veille de chaque échéance à 10h00.</p>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <select class="input" id="rap-canal" style="width:auto">
            <option value="SMS">SMS — <?= h(substr($p['tel'], 0, 2) . ' •• •• •• ' . substr(preg_replace('/\D/', '', $p['tel']), -2)) ?></option>
            <option value="MAIL">E-mail — <?= h(substr($p['email'], 0, 2) . '•••••@' . substr(strstr($p['email'], '@'), 1)) ?></option>
          </select>
          <button class="btn btn-sm" id="btn-rappel" type="button">Activer & tester</button>
        </div>
        <p class="sub" id="rap-msg" style="margin:10px 0 0;min-height:16px"></p>
      </div>
    </div>
  </div>
</div>

<!-- ----------------------------- calendrier ---------------------------- -->
<div class="card">
  <div class="card-h">
    <h2><em>▦</em>Calendrier des pointages — <?= h($moisNom) ?> (EX-PPS-01)</h2>
    <div style="display:flex;gap:8px">
      <a class="btn btn-ghost btn-sm" href="espace.php?y=<?= $y ?>&m=<?= $m - 1 ?>">←</a>
      <a class="btn btn-ghost btn-sm" href="espace.php?y=<?= $y ?>&m=<?= $m + 1 ?>">→</a>
    </div>
  </div>
  <div class="card-b">
    <div class="cal">
      <?php foreach (['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] as $dow): ?><div class="cal-head"><?= $dow ?></div><?php endforeach; ?>
      <?php for ($i = 0; $i < $firstDow; $i++): ?><div class="cal-day empty"></div><?php endfor; ?>
      <?php for ($d = 1; $d <= $daysInMonth; $d++):
          $isToday = ($d == (int) $today->format('j') && $m == (int) $today->format('n') && $y == (int) $today->format('Y'));
          $isEch = in_array($d, $echDays, true);
          $isDone = isset($doneDays[$d]);
          $tag = '';
          if ($isDone) { $tag = '<span class="tag done">✓ ' . h(substr($doneDays[$d], -6)) . '</span>'; }
          elseif ($isEch) {
              $past = mktime(18, 0, 0, $m, $d, $y) < time();
              $tag = $past ? '<span class="tag late">dépassée</span>' : '<span class="tag due">pointage</span>';
          }
      ?>
        <div class="cal-day <?= $isToday ? 'today' : '' ?>"><?= $d ?><?= $tag ?></div>
      <?php endfor; ?>
    </div>
    <p class="sub" style="margin:12px 0 0">Cadence : <?= h($p['freq_label']) ?> · les échéances passées sans pointage apparaissent en rouge.</p>
  </div>
</div>

<!-- ----------------------------- historique ---------------------------- -->
<div class="card">
  <div class="card-h"><h2><em>≡</em>Historique & attestations (EX-PPS-03)</h2><span class="chip ink"><?= count($histRows) ?> pointage(s)</span></div>
  <div class="card-b" style="padding:0">
    <?php if (!$histRows): ?><p style="padding:30px;text-align:center;color:rgba(12,23,35,.5);margin:0">Aucun pointage enregistré pour le moment.</p><?php endif; ?>
    <?php foreach ($histRows as $r): ?>
      <div style="display:flex;align-items:center;gap:14px;padding:13px 18px;border-top:1px solid var(--line);flex-wrap:wrap">
        <span class="avatar">⏱</span>
        <div style="min-width:180px"><b style="color:var(--navy)"><?= h(fmt_date($r['date_iso'])) ?></b><br><span class="sub"><?= h(fmt_heure($r['date_iso'])) ?> · <?= h($r['ref']) ?></span></div>
        <span style="flex:1;font-size:12.5px;color:rgba(12,23,35,.65)"><?= h($r['lieu']) ?> — <?= h($r['agent']) ?></span>
        <span class="chip royal"><?= h($r['canal']) ?></span>
        <?= $r['statut'] === 'Validé' ? '<span class="chip ok">Scellé & horodaté</span>' : '<span class="chip warn">À sceller</span>' ?>
        <a class="btn btn-ghost btn-sm" href="espace.php?att=<?= (int) $r['id'] ?>">Attestation</a>
      </div>
    <?php endforeach; ?>
  </div>
</div>

<?php if ($att): ?>
  <div class="receipt print-zone" id="attestation">
    <div class="receipt-head">
      <div>
        <div style="font-family:var(--font-d);font-weight:900;font-size:20px;text-transform:uppercase;color:var(--navy)">Attestation de pointage</div>
        <div class="sub">Contrôle judiciaire — art. 138 CPP · <?= h($att['ref']) ?></div>
      </div>
      <span class="stamp" style="animation:none">Authentique</span>
    </div>
    <div class="detail-grid" style="margin-top:14px">
      <div>
        <dt>Personne contrôlée</dt><dd><?= h($p['nom']) ?> <?= h($p['prenom']) ?></dd>
        <dt>Date & heure légales</dt><dd><?= h(fmt_datetime($att['date_iso'])) ?></dd>
        <dt>Lieu</dt><dd><?= h($att['lieu']) ?></dd>
      </div>
      <div>
        <dt>Agent vérificateur</dt><dd><?= h($att['agent']) ?></dd>
        <dt>Canal</dt><dd><?= h($att['canal']) ?> — OTP confirmé</dd>
        <dt>Signature</dt><div class="sig-img" style="margin-top:6px"><img src="<?= h($att['signature']) ?>" alt="Signature"></div>
      </div>
    </div>
    <dt>Empreinte SHA-256</dt>
    <div class="hashbox"><?= h($att['hash']) ?></div>
  </div>
  <div class="no-print" style="display:flex;gap:10px;margin-top:14px">
    <button class="btn" onclick="window.print()" type="button">🖨 Télécharger / imprimer l'attestation</button>
    <a class="btn btn-ghost" href="espace.php">Fermer</a>
  </div>
<?php endif; ?>

<script>
(function () {
  var target = new Date(<?= $nextTs * 1000 ?>);
  function pad(n) { return String(n).padStart(2, "0"); }
  function tick() {
    var s = Math.max(0, Math.floor((target - Date.now()) / 1000));
    document.getElementById("cd-d").textContent = pad(Math.floor(s / 86400));
    document.getElementById("cd-h").textContent = pad(Math.floor((s % 86400) / 3600));
    document.getElementById("cd-m").textContent = pad(Math.floor((s % 3600) / 60));
    document.getElementById("cd-s").textContent = pad(s % 60);
  }
  tick(); setInterval(tick, 1000);

  var sel = document.getElementById("rap-canal");
  sel.value = localStorage.getItem("pjc-rappel-canal") || "SMS";
  document.getElementById("btn-rappel").onclick = function () {
    localStorage.setItem("pjc-rappel-canal", sel.value);
    fetch("api.php?action=rappel", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ canal: sel.value, apercu: "Rappel : votre pointage est attendu demain avant 18h00." })
    }).then(function (r) { return r.json(); }).then(function (r) {
      document.getElementById("rap-msg").textContent = r.ok
        ? ("✓ Rappel J-1 programmé par " + sel.value + " — un envoi de test a été journalisé.")
        : r.msg;
    });
  };
})();
</script>
<?php pjc_foot(); ?>
