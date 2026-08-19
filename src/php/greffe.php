<?php
/* ================================================================
   PJC — portail greffe (consultation & suivi) — EX-GRE-01→05
   ================================================================ */
require __DIR__ . '/includes/bootstrap.php';
require __DIR__ . '/includes/layout.php';
require_login('greffe', 'admin');

$db = db();

/* ----------------------- actions POST (signalements) ------------------ */
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $act = $_POST['act'] ?? '';
    if ($act === 'creer') {
        $pid = (int) ($_POST['personne_id'] ?? 0);
        $motif = trim($_POST['motif'] ?? '');
        if ($pid > 0 && $motif !== '') {
            $db->prepare("INSERT INTO signalements (personne_id, motif, cree_par, etat, cree_le) VALUES (?,?,?, 'En attente', ?)")
               ->execute([$pid, $motif, current_user(), now()]);
            audit('SIGNALEMENT_CREE', "personne #{$pid} — {$motif}");
            $_SESSION['flash'] = ['ok', 'Signalement créé — il apparaîtra au JLD et au parquet.'];
        }
    } elseif ($act === 'transmettre') {
        $id = (int) ($_POST['sig_id'] ?? 0);
        $db->prepare("UPDATE signalements SET etat = 'Transmis', transmis_le = ? WHERE id = ?")->execute([now(), $id]);
        audit('SIGNALEMENT_TRANSMIS', "signalement #{$id} — transmis au JLD et au parquet (art. 141-2 CPP)");
        $_SESSION['flash'] = ['ok', 'Signalement transmis au JLD et au parquet.'];
    } elseif ($act === 'acquitter') {
        $id = (int) ($_POST['sig_id'] ?? 0);
        $ref = 'JLD-' . date('Y') . '-' . str_pad((string) random_int(100, 999), 3, '0', STR_PAD_LEFT);
        $db->prepare("UPDATE signalements SET etat = 'Pris en charge', acquitte_le = ?, ref_acquit = ? WHERE id = ?")->execute([now(), $ref, $id]);
        audit('SIGNALEMENT_ACQUITTE', "signalement #{$id} — accusé de prise en charge {$ref}");
        $_SESSION['flash'] = ['ok', "Accusé de prise en charge {$ref} enregistré."];
    }
    header('Location: greffe.php');
    exit;
}

/* ----------------------------- export CSV ----------------------------- */
if (($_GET['export'] ?? '') === 'csv') {
    audit('EXPORT_CSV', 'Export CSV du registre des pointages (filtres courants)');
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="pjc-greffe-' . date('Y-m-d') . '.csv"');
    echo "\xEF\xBB\xBF";
    $out = fopen('php://output', 'w');
    fputcsv($out, ['Référence', 'Nom', 'Prénom', 'Dossier', 'Date', 'Agent', 'Lieu', 'Canal', 'Statut', 'Empreinte'], ';');
    $rows = $db->query("SELECT r.*, p.nom, p.prenom, p.dossier FROM pointages r JOIN personnes p ON p.id = r.personne_id ORDER BY r.date_iso DESC")->fetchAll();
    foreach ($rows as $r) {
        fputcsv($out, [$r['ref'], $r['nom'], $r['prenom'], $r['dossier'], $r['date_iso'], $r['agent'], $r['lieu'], $r['canal'], $r['statut'], $r['hash']], ';');
    }
    fclose($out);
    exit;
}

/* ------------------------------ filtres ------------------------------- */
$q     = trim($_GET['q'] ?? '');
$canal = $_GET['canal'] ?? '';
$juge  = trim($_GET['juge'] ?? '');
$du    = $_GET['du'] ?? '';
$au    = $_GET['au'] ?? '';

$where = [];
$args  = [];
if ($q !== '') {
    $where[] = "(p.nom LIKE ? OR p.prenom LIKE ? OR p.dossier LIKE ? OR r.ref LIKE ? OR r.agent LIKE ?)";
    $like = "%{$q}%";
    array_push($args, $like, $like, $like, $like, $like);
}
if ($canal !== '') { $where[] = "r.canal = ?"; $args[] = $canal; }
if ($juge !== '')  { $where[] = "p.juge LIKE ?"; $args[] = "%{$juge}%"; }
if ($du !== '')    { $where[] = "r.date_iso >= ?"; $args[] = $du . ' 00:00:00'; }
if ($au !== '')    { $where[] = "r.date_iso <= ?"; $args[] = $au . ' 23:59:59'; }
$sql = "SELECT r.*, p.nom, p.prenom, p.dossier, p.juge, p.freq_jours, p.id AS pid
        FROM pointages r JOIN personnes p ON p.id = r.personne_id";
if ($where) { $sql .= ' WHERE ' . implode(' AND ', $where); }
$sql .= ' ORDER BY r.date_iso DESC LIMIT 500';
$st = $db->prepare($sql);
$st->execute($args);
$rows = $st->fetchAll();

/* ------------------------------- stats -------------------------------- */
$last7     = (int) $db->query("SELECT COUNT(*) FROM pointages WHERE date_iso >= DATE_SUB(NOW(), INTERVAL 7 DAY)")->fetchColumn();
$nbMesures = (int) $db->query("SELECT COUNT(*) FROM personnes")->fetchColumn();
$personnes = $db->query("SELECT * FROM personnes ORDER BY nom")->fetchAll();
$manquements = [];
foreach ($personnes as $p) {
    [$label, $tone] = statut_mesure($p);
    if ($tone === 'danger') { $manquements[] = $p; }
}
$days = [];
$raw = $db->query("SELECT DATE(date_iso) AS d, COUNT(*) AS n FROM pointages WHERE date_iso >= DATE_SUB(CURDATE(), INTERVAL 13 DAY) GROUP BY DATE(date_iso)")->fetchAll();
$byDay = [];
foreach ($raw as $r) { $byDay[$r['d']] = (int) $r['n']; }
for ($i = 13; $i >= 0; $i--) {
    $d = date('Y-m-d', strtotime("-{$i} days"));
    $days[] = ['d' => $d, 'n' => $byDay[$d] ?? 0, 'today' => $i === 0];
}
$maxN = max(1, ...array_column($days, 'n'));

$signalements = $db->query("SELECT s.*, p.nom, p.prenom, p.dossier FROM signalements s JOIN personnes p ON p.id = s.personne_id ORDER BY s.cree_le DESC")->fetchAll();

/* --------------------------- détail pointage -------------------------- */
$detail = null;
$detailP = null;
if (isset($_GET['detail'])) {
    $st = $db->prepare("SELECT r.*, p.nom, p.prenom, p.dossier, p.juge, p.naissance, p.freq_label, p.id AS pid FROM pointages r JOIN personnes p ON p.id = r.personne_id WHERE r.id = ?");
    $st->execute([(int) $_GET['detail']]);
    $detail = $st->fetch();
    if ($detail) {
        audit('CONSULTATION_DOSSIER', "{$detail['ref']} — {$detail['nom']} {$detail['prenom']} ({$detail['dossier']})");
        $detailP = $detail;
    }
}

pjc_head('Portail greffe', 'greffe');
?>

<?php if (isset($_SESSION['flash'])): [$tone, $msg] = $_SESSION['flash']; unset($_SESSION['flash']); ?>
  <div class="flash <?= h($tone) ?> fadeup"><?= h($msg) ?></div>
<?php endif; ?>

<div class="card-h" style="background:#fff;border:1px solid var(--line);margin-bottom:18px">
  <h2><em>02</em>Suivi des pointages — greffe JLD</h2>
  <div style="display:flex;gap:10px;flex-wrap:wrap">
    <a class="btn btn-ghost btn-sm" href="greffe.php?export=csv" onclick="return confirmExport()">⬇ Exporter CSV</a>
  </div>
</div>

<?php if ($detail): ?>
  <!-- ------------------------- détail (imprimable) ------------------------- -->
  <div class="receipt print-zone">
    <div class="receipt-head">
      <div>
        <div style="font-family:var(--font-d);font-weight:900;font-size:20px;text-transform:uppercase;color:var(--navy)">Pointage <?= h($detail['ref']) ?></div>
        <div class="sub">Extrait du registre — consultation greffe</div>
      </div>
      <span class="stamp" style="animation:none">Consulté</span>
    </div>
    <div class="detail-grid" style="margin-top:14px">
      <div>
        <dt>Personne contrôlée</dt><dd><?= h($detail['nom']) ?> <?= h($detail['prenom']) ?> — né(e) le <?= h($detail['naissance']) ?></dd>
        <dt>Dossier / juge</dt><dd><?= h($detail['dossier']) ?> · <?= h($detail['juge']) ?></dd>
        <dt>Date & heure légales</dt><dd><?= h(fmt_datetime($detail['date_iso'])) ?></dd>
        <dt>Horodatage technique</dt><dd><?= h($detail['date_iso']) ?></dd>
      </div>
      <div>
        <dt>Agent vérificateur</dt><dd><?= h($detail['agent']) ?></dd>
        <dt>Lieu</dt><dd><?= h($detail['lieu']) ?></dd>
        <dt>Canal</dt><dd><?= h($detail['canal']) ?> — OTP confirmé</dd>
        <dt>Statut</dt><dd><?= h($detail['statut']) ?></dd>
        <dt>Signature numérisée</dt>
        <div class="sig-img" style="margin-top:6px"><img src="<?= h($detail['signature']) ?>" alt="Signature"></div>
      </div>
    </div>
    <dt>Empreinte SHA-256</dt>
    <div class="hashbox"><?= h($detail['hash']) ?></div>
  </div>
  <div class="no-print" style="margin:14px 0 22px;display:flex;gap:10px">
    <button class="btn" onclick="window.print()" type="button">🖨 Imprimer / PDF</button>
    <a class="btn btn-ghost" href="greffe.php">← Retour au registre</a>
  </div>
<?php else: ?>

  <div class="stats">
    <div class="stat navy"><b><?= $last7 ?></b><small>Pointages · 7 jours</small></div>
    <div class="stat danger"><b><?= count($manquements) ?></b><small>Manquements à signaler</small></div>
    <div class="stat warn"><b><?= max(0, $nbMesures - (int) $db->query("SELECT COUNT(DISTINCT personne_id) FROM pointages")->fetchColumn()) ?></b><small>Personnes à convoquer</small></div>
    <div class="stat"><b style="color:var(--navy)"><?= $nbMesures ?></b><small>Mesures suivies</small></div>
  </div>

  <?php if ($manquements): ?>
    <div class="flash err fadeup">
      <b>Signalements requis (EX-GRE-04) :</b>
      <?= h(implode(', ', array_map(fn($p) => $p['nom'] . ' ' . $p['prenom'], $manquements))) ?>
      — délai de pointage dépassé. Le JLD et le parquet doivent être avisés sous 24 h.
    </div>
  <?php endif; ?>

  <div class="card">
    <div class="card-h"><h2><em>▮</em>Activité — 14 derniers jours</h2><span class="sub"><?= count($rows) ?> résultat(s) affiché(s)</span></div>
    <div class="card-b">
      <div class="chart">
        <?php foreach ($days as $d): ?>
          <div class="col <?= $d['today'] ? 'today' : '' ?>" title="<?= h($d['d']) ?> — <?= $d['n'] ?> pointage(s)">
            <span class="n"><?= $d['n'] ?: '' ?></span>
            <div class="bar" style="height:<?= max(4, (int) ($d['n'] / $maxN * 105)) ?>px"></div>
            <span class="d"><?= substr($d['d'], 8, 2) ?></span>
          </div>
        <?php endforeach; ?>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-h"><h2><em>03</em>Registre des pointages</h2></div>
    <div class="card-b">
      <form class="filters" method="get">
        <div class="grow"><label class="lbl" for="q">Recherche</label><input class="input" id="q" name="q" value="<?= h($q) ?>" placeholder="Nom, dossier, référence, agent…"></div>
        <div><label class="lbl" for="canal">Canal</label>
          <select class="input" id="canal" name="canal">
            <option value="">Tous</option>
            <option value="SMS" <?= $canal === 'SMS' ? 'selected' : '' ?>>SMS</option>
            <option value="MAIL" <?= $canal === 'MAIL' ? 'selected' : '' ?>>E-mail</option>
          </select></div>
        <div><label class="lbl" for="juge">Juge rapporteur</label><input class="input" id="juge" name="juge" value="<?= h($juge) ?>" placeholder="LAVIGNE…"></div>
        <div><label class="lbl" for="du">Du</label><input class="input" id="du" name="du" type="date" value="<?= h($du) ?>"></div>
        <div><label class="lbl" for="au">Au</label><input class="input" id="au" name="au" type="date" value="<?= h($au) ?>"></div>
        <button class="btn" type="submit">Filtrer</button>
        <a class="btn btn-ghost" href="greffe.php">Réinit.</a>
      </form>

      <table class="tbl">
        <thead><tr><th>Référence</th><th>Personne</th><th>Date & heure</th><th>Agent</th><th>Canal</th><th>Lieu</th><th>Statut</th><th></th></tr></thead>
        <tbody>
        <?php foreach ($rows as $r): ?>
          <tr>
            <td><span class="ref"><?= h($r['ref']) ?></span></td>
            <td><b style="color:var(--navy)"><?= h($r['nom']) ?> <?= h($r['prenom']) ?></b><br><span class="sub"><?= h($r['dossier']) ?></span></td>
            <td><?= h(fmt_date($r['date_iso'])) ?><br><span class="sub"><?= h(fmt_heure($r['date_iso'])) ?></span></td>
            <td style="white-space:nowrap"><?= h($r['agent']) ?></td>
            <td><span class="chip royal"><?= h($r['canal']) ?></span></td>
            <td class="sub" style="max-width:180px"><?= h($r['lieu']) ?></td>
            <td><?= $r['statut'] === 'Validé' ? '<span class="chip ok">Validé</span>' : '<span class="chip warn">À sceller</span>' ?></td>
            <td><a class="btn btn-ghost btn-sm" href="greffe.php?detail=<?= (int) $r['id'] ?>">Détail</a></td>
          </tr>
        <?php endforeach; ?>
        <?php if (!$rows): ?><tr><td colspan="8" style="text-align:center;padding:30px;color:rgba(12,23,35,.5)">Aucun pointage ne correspond aux critères.</td></tr><?php endif; ?>
        </tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <div class="card-h"><h2><em>04</em>Signalements JLD / parquet (EX-GRE-04)</h2></div>
    <div class="card-b">
      <form method="post" class="filters" style="margin-bottom:18px">
        <input type="hidden" name="act" value="creer">
        <div><label class="lbl" for="sig-p">Personne</label>
          <select class="input" id="sig-p" name="personne_id">
            <?php foreach ($personnes as $p): ?><option value="<?= (int) $p['id'] ?>"><?= h($p['nom']) ?> <?= h($p['prenom']) ?> — <?= h($p['dossier']) ?></option><?php endforeach; ?>
          </select></div>
        <div class="grow"><label class="lbl" for="sig-m">Motif</label><input class="input" id="sig-m" name="motif" required placeholder="Absence de pointage depuis le…"></div>
        <button class="btn btn-red" type="submit">Créer le signalement</button>
      </form>
      <table class="tbl">
        <thead><tr><th>Personne</th><th>Motif</th><th>Créé le</th><th>État</th><th>Action</th></tr></thead>
        <tbody>
        <?php foreach ($signalements as $s): ?>
          <tr>
            <td><b style="color:var(--navy)"><?= h($s['nom']) ?> <?= h($s['prenom']) ?></b><br><span class="sub"><?= h($s['dossier']) ?></span></td>
            <td style="max-width:280px"><?= h($s['motif']) ?></td>
            <td class="sub"><?= h(fmt_datetime($s['cree_le'])) ?></td>
            <td>
              <?php if ($s['etat'] === 'En attente'): ?><span class="chip warn">En attente</span>
              <?php elseif ($s['etat'] === 'Transmis'): ?><span class="chip royal">Transmis</span><br><span class="sub"><?= h(fmt_datetime($s['transmis_le'])) ?></span>
              <?php else: ?><span class="chip ok">Pris en charge</span><br><span class="sub">Accusé <?= h($s['ref_acquit']) ?></span><?php endif; ?>
            </td>
            <td>
              <?php if ($s['etat'] === 'En attente'): ?>
                <form method="post" style="margin:0"><input type="hidden" name="act" value="transmettre"><input type="hidden" name="sig_id" value="<?= (int) $s['id'] ?>"><button class="btn btn-sm" type="submit">Transmettre</button></form>
              <?php elseif ($s['etat'] === 'Transmis'): ?>
                <form method="post" style="margin:0"><input type="hidden" name="act" value="acquitter"><input type="hidden" name="sig_id" value="<?= (int) $s['id'] ?>"><button class="btn btn-ghost btn-sm" type="submit">Accuser réception</button></form>
              <?php else: ?><span class="sub">Clos</span><?php endif; ?>
            </td>
          </tr>
        <?php endforeach; ?>
        <?php if (!$signalements): ?><tr><td colspan="5" style="text-align:center;padding:24px;color:rgba(12,23,35,.5)">Aucun signalement — le registre est à jour.</td></tr><?php endif; ?>
        </tbody>
      </table>
    </div>
  </div>
<?php endif; ?>

<script>
function confirmExport() { return true; } /* l'export est journalisé côté serveur (EX-GRE-05) */
</script>
<?php pjc_foot(); ?>
