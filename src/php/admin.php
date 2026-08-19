<?php
/* ================================================================
   PJC — administration & audit — EX-ADM-01→03
   ================================================================ */
require __DIR__ . '/includes/bootstrap.php';
require __DIR__ . '/includes/layout.php';
require_login('admin');

$db = db();

/* ------------------------------ actions ------------------------------ */
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $act = $_POST['act'] ?? '';
    if ($act === 'agent_ajouter') {
        $badge = strtoupper(trim($_POST['badge'] ?? ''));
        $nom = strtoupper(trim($_POST['nom'] ?? ''));
        $grade = trim($_POST['grade'] ?? '');
        $siteId = (int) ($_POST['site_id'] ?? 0);
        if ($badge !== '' && $nom !== '' && $siteId > 0) {
            $site = $db->prepare("SELECT nom FROM sites WHERE id = ?");
            $site->execute([$siteId]);
            $db->prepare("INSERT INTO agents (badge, nom, grade, site, actif) VALUES (?,?,?,?,1)")
               ->execute([$badge, $nom, $grade !== '' ? $grade : '—', (string) $site->fetchColumn()]);
            $db->prepare("INSERT IGNORE INTO habilitations (compte, terminal) VALUES (?, 1)")->execute([$badge]);
            audit('ADMIN_COMPTE_CREE', "compte agent {$badge} — {$nom}");
            $_SESSION['flash'] = ['ok', "Compte {$badge} créé avec accès terminal."];
        }
    } elseif ($act === 'agent_toggle') {
        $badge = $_POST['badge'] ?? '';
        $db->prepare("UPDATE agents SET actif = 1 - actif, revue = ? WHERE badge = ?")->execute([date('d/m/Y'), $badge]);
        audit('ADMIN_COMPTE_MAJ', "compte agent {$badge} — activation/suspension (revue trimestrielle)");
        $_SESSION['flash'] = ['ok', "Compte {$badge} mis à jour."];
    } elseif ($act === 'site_ajouter') {
        $nom = trim($_POST['nom'] ?? '');
        $type = $_POST['type'] ?? 'Commissariat';
        $ressort = trim($_POST['ressort'] ?? 'TJ Bordeaux');
        if ($nom !== '') {
            $db->prepare("INSERT INTO sites (nom, type, ressort, actif) VALUES (?,?,?,1)")->execute([$nom, $type, $ressort]);
            audit('ADMIN_SITE_CREE', "site ajouté : {$nom} ({$type}, {$ressort})");
            $_SESSION['flash'] = ['ok', 'Site ajouté.'];
        }
    } elseif ($act === 'site_toggle') {
        $db->prepare("UPDATE sites SET actif = 1 - actif WHERE id = ?")->execute([(int) ($_POST['site_id'] ?? 0)]);
        audit('ADMIN_SITE_MAJ', 'statut de site modifié');
        $_SESSION['flash'] = ['ok', 'Site mis à jour.'];
    } elseif ($act === 'hab_save') {
        $db->exec("DELETE FROM habilitations");
        $ins = $db->prepare("INSERT INTO habilitations (compte, terminal, greffe, export_csv, signalement) VALUES (?,?,?,?,?)");
        foreach ($db->query("SELECT badge FROM agents")->fetchAll(PDO::FETCH_COLUMN) as $badge) {
            $ins->execute([
                $badge,
                isset($_POST["t_{$badge}"]) ? 1 : 0,
                isset($_POST["g_{$badge}"]) ? 1 : 0,
                isset($_POST["e_{$badge}"]) ? 1 : 0,
                isset($_POST["s_{$badge}"]) ? 1 : 0,
            ]);
        }
        audit('ADMIN_HABILITATIONS_MAJ', 'matrice des habilitations enregistrée');
        $_SESSION['flash'] = ['ok', 'Habilitations enregistrées.'];
    }
    header('Location: admin.php');
    exit;
}

/* --------------------------- export audit JSON ------------------------ */
if (($_GET['export'] ?? '') === 'audit') {
    audit('EXPORT_AUDIT', 'Export JSON du journal d\'audit');
    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename="pjc-audit-' . date('Y-m-d') . '.json"');
    echo json_encode($db->query("SELECT * FROM audit ORDER BY id")->fetchAll(), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

/* ------------------------------ données ------------------------------- */
$agents = $db->query("SELECT * FROM agents ORDER BY badge")->fetchAll();
$sites  = $db->query("SELECT * FROM sites ORDER BY nom")->fetchAll();
$perms  = [];
foreach ($db->query("SELECT * FROM habilitations")->fetchAll() as $h) { $perms[$h['compte']] = $h; }

$auditRows = $db->query("SELECT * FROM audit ORDER BY id DESC LIMIT 120")->fetchAll();
$totalAudit = (int) $db->query("SELECT COUNT(*) FROM audit")->fetchColumn();
$verify = null;
if (($_GET['verify'] ?? '') === '1') {
    [$ok, $total, $broken] = verify_chain();
    $verify = ['ok' => $ok, 'total' => $total, 'broken' => $broken];
    audit('AUDIT_VERIFICATION', $ok ? "intégrité confirmée sur {$total} maillons" : "RUPTURE détectée au maillon #{$broken}");
}

/* indicateurs (EX-ADM-03) */
$totalPts = (int) $db->query("SELECT COUNT(*) FROM pointages")->fetchColumn();
$sms = (int) $db->query("SELECT COUNT(*) FROM pointages WHERE canal = 'SMS'")->fetchColumn();
$mail = $totalPts - $sms;
$parRessort = [];
foreach ($db->query("SELECT s.ressort, COUNT(r.id) AS n FROM pointages r JOIN sites s ON s.nom = r.lieu GROUP BY s.ressort ORDER BY n DESC")->fetchAll() as $r) {
    $parRessort[$r['ressort']] = (int) $r['n'];
}
$maxR = max(1, ...array_values($parRessort ?: [1]));

pjc_head('Administration', 'admin');
?>

<?php if (isset($_SESSION['flash'])): [$tone, $msg] = $_SESSION['flash']; unset($_SESSION['flash']); ?>
  <div class="flash <?= h($tone) ?> fadeup"><?= h($msg) ?></div>
<?php endif; ?>

<div class="card-h" style="background:#fff;border:1px solid var(--line);margin-bottom:18px">
  <h2><em>04</em>Back-office — administration PJC (EX-ADM-01)</h2>
  <span class="chip danger">Accès sensible — toutes vos actions sont journalisées</span>
</div>

<div class="stats">
  <div class="stat navy"><b><?= $totalPts ?></b><small>Pointages scellés</small></div>
  <div class="stat"><b style="color:var(--royal)"><?= count($agents) ?></b><small>Comptes agents</small></div>
  <div class="stat"><b style="color:var(--royal)"><?= count($sites) ?></b><small>Sites de pointage</small></div>
  <div class="stat warn"><b><?= $totalAudit ?></b><small>Maillons d'audit</small></div>
</div>

<div class="detail-grid">
  <!-- ------------------------------ agents ----------------------------- -->
  <div class="card">
    <div class="card-h"><h2><em>A</em>Comptes agents</h2></div>
    <div class="card-b" style="padding:0 0 14px">
      <table class="tbl">
        <thead><tr><th>Badge</th><th>Nom</th><th>Grade</th><th>Site</th><th>Revue</th><th>État</th><th></th></tr></thead>
        <tbody>
        <?php foreach ($agents as $a): ?>
          <tr>
            <td class="mono" style="font-weight:700;color:var(--royal)"><?= h($a['badge']) ?></td>
            <td><?= h($a['nom']) ?></td>
            <td class="sub"><?= h($a['grade']) ?></td>
            <td class="sub"><?= h($a['site']) ?></td>
            <td class="sub"><?= h($a['revue'] ?? '—') ?></td>
            <td><?= $a['actif'] ? '<span class="chip ok">Actif</span>' : '<span class="chip danger">Suspendu</span>' ?></td>
            <td>
              <form method="post" style="margin:0"><input type="hidden" name="act" value="agent_toggle"><input type="hidden" name="badge" value="<?= h($a['badge']) ?>">
                <button class="btn btn-ghost btn-sm" type="submit"><?= $a['actif'] ? 'Suspendre' : 'Réactiver' ?></button></form>
            </td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
      <form method="post" class="filters" style="padding:14px 18px 0;margin:0">
        <input type="hidden" name="act" value="agent_ajouter">
        <div><label class="lbl">Badge</label><input class="input" name="badge" required placeholder="GPX-1234"></div>
        <div><label class="lbl">Nom</label><input class="input" name="nom" required placeholder="P. DUPONT"></div>
        <div><label class="lbl">Grade</label><input class="input" name="grade" placeholder="Gardien de la paix"></div>
        <div><label class="lbl">Site</label>
          <select class="input" name="site_id"><?php foreach ($sites as $s): ?><option value="<?= (int) $s['id'] ?>"><?= h($s['nom']) ?></option><?php endforeach; ?></select></div>
        <button class="btn" type="submit">+ Créer</button>
      </form>
    </div>
  </div>

  <div>
    <!-- ------------------------------ sites ------------------------------ -->
    <div class="card">
      <div class="card-h"><h2><em>B</em>Sites de pointage</h2></div>
      <div class="card-b" style="padding:0 0 14px">
        <table class="tbl">
          <thead><tr><th>Site</th><th>Type</th><th>Ressort</th><th>État</th><th></th></tr></thead>
          <tbody>
          <?php foreach ($sites as $s): ?>
            <tr>
              <td><?= h($s['nom']) ?></td>
              <td class="sub"><?= h($s['type']) ?></td>
              <td class="sub"><?= h($s['ressort']) ?></td>
              <td><?= $s['actif'] ? '<span class="chip ok">Actif</span>' : '<span class="chip ink">Fermé</span>' ?></td>
              <td><form method="post" style="margin:0"><input type="hidden" name="act" value="site_toggle"><input type="hidden" name="site_id" value="<?= (int) $s['id'] ?>">
                <button class="btn btn-ghost btn-sm" type="submit"><?= $s['actif'] ? 'Fermer' : 'Rouvrir' ?></button></form></td>
            </tr>
          <?php endforeach; ?>
          </tbody>
        </table>
        <form method="post" class="filters" style="padding:14px 18px 0;margin:0">
          <input type="hidden" name="act" value="site_ajouter">
          <div class="grow"><label class="lbl">Nom du site</label><input class="input" name="nom" required placeholder="Commissariat de…"></div>
          <div><label class="lbl">Type</label>
            <select class="input" name="type"><option>Commissariat</option><option>Brigade</option></select></div>
          <div><label class="lbl">Ressort</label><input class="input" name="ressort" value="TJ Bordeaux"></div>
          <button class="btn" type="submit">+ Ajouter</button>
        </form>
      </div>
    </div>

    <!-- --------------------------- indicateurs --------------------------- -->
    <div class="card">
      <div class="card-h"><h2><em>C</em>Activité par ressort (EX-ADM-03)</h2></div>
      <div class="card-b">
        <?php foreach ($parRessort as $res => $n): ?>
          <div style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;font-family:var(--font-m);font-size:11px;margin-bottom:4px">
              <span style="font-weight:700;color:var(--navy)"><?= h($res) ?></span><span><?= $n ?> ptg · <?= (int) round($n / max(1, $totalPts) * 100) ?> %</span>
            </div>
            <div style="height:14px;background:var(--paper);border:1px solid var(--line)">
              <div style="height:100%;width:<?= (int) ($n / $maxR * 100) ?>%;background:<?= $res === 'TJ Bordeaux' ? 'var(--royal)' : 'var(--crimson)' ?>;animation:grow .6s both;transform-origin:left"></div>
            </div>
          </div>
        <?php endforeach; ?>
        <p class="sub" style="margin:6px 0 0">Répartition SMS / e-mail : <b><?= $sms ?></b> SMS · <b><?= $mail ?></b> e-mails.</p>
      </div>
    </div>
  </div>
</div>

<!-- ---------------------------- habilitations --------------------------- -->
<div class="card">
  <div class="card-h"><h2><em>D</em>Matrice des habilitations</h2><span class="sub">Revue trimestrielle obligatoire — moindres privilèges</span></div>
  <div class="card-b" style="padding:0 0 14px">
    <form method="post">
      <input type="hidden" name="act" value="hab_save">
      <table class="tbl">
        <thead><tr><th>Compte</th><th>Terminal de pointage</th><th>Portail greffe</th><th>Export CSV</th><th>Signalements</th></tr></thead>
        <tbody>
        <?php foreach ($agents as $a): $hp = $perms[$a['badge']] ?? ['terminal' => 0, 'greffe' => 0, 'export_csv' => 0, 'signalement' => 0]; ?>
          <tr>
            <td class="mono" style="font-weight:700;color:var(--royal)"><?= h($a['badge']) ?> <?= !$a['actif'] ? '<span class="chip danger">suspendu</span>' : '' ?></td>
            <?php foreach ([['t', 'terminal'], ['g', 'greffe'], ['e', 'export_csv'], ['s', 'signalement']] as [$k, $col]): ?>
              <td><input type="checkbox" name="<?= $k ?>_<?= h($a['badge']) ?>" value="1" <?= !empty($hp[$col]) ? 'checked' : '' ?> style="width:18px;height:18px;cursor:pointer"></td>
            <?php endforeach; ?>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
      <div style="padding:14px 18px 0"><button class="btn btn-red" type="submit">Enregistrer la matrice</button></div>
    </form>
  </div>
</div>

<!-- ------------------------------- audit -------------------------------- -->
<div class="card">
  <div class="card-h">
    <h2><em>E</em>Journal d'audit scellé (EX-ADM-02) — <?= $totalAudit ?> maillons</h2>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <a class="btn btn-ghost btn-sm" href="admin.php?verify=1">✓ Vérifier l'intégrité</a>
      <a class="btn btn-ghost btn-sm" href="admin.php?export=audit">⬇ Export JSON</a>
    </div>
  </div>
  <?php if ($verify): ?>
    <div class="flash <?= $verify['ok'] ? 'ok' : 'err' ?> fadeup">
      <?php if ($verify['ok']): ?>
        <b>Intégrité confirmée.</b> Les <?= $verify['total'] ?> maillons de la chaîne SHA-256 sont cohérents — aucune altération détectée.
      <?php else: ?>
        <b>RUPTURE DE CHAÎNE</b> au maillon #<?= $verify['broken'] ?> — investiguer immédiatement (incident de sécurité).
      <?php endif; ?>
    </div>
  <?php endif; ?>
  <div class="card-b" style="padding:0">
    <table class="tbl">
      <thead><tr><th>#</th><th>Horodatage</th><th>Action</th><th>Détails</th><th>Acteur</th><th>Empreinte (12 car.)</th></tr></thead>
      <tbody>
      <?php foreach ($auditRows as $a): ?>
        <tr>
          <td class="mono"><?= (int) $a['id'] ?></td>
          <td class="mono" style="white-space:nowrap"><?= h(fmt_datetime($a['ts'])) ?></td>
          <td><span class="chip <?= strpos($a['action'], 'POINTAGE') !== false || strpos($a['action'], 'SCELLEMENT') !== false ? 'ok' : (strpos($a['action'], 'ADMIN') !== false ? 'danger' : (strpos($a['action'], 'OTP') !== false ? 'royal' : 'ink')) ?>"><?= h($a['action']) ?></span></td>
          <td style="max-width:340px;font-size:12.5px"><?= h($a['details']) ?></td>
          <td class="sub" style="white-space:nowrap"><?= h($a['acteur']) ?><br><span class="mono" style="font-size:9.5px"><?= h($a['profil']) ?></span></td>
          <td class="mono" style="font-size:10.5px;color:var(--royal)"><?= h(substr($a['hash'], 0, 12)) ?>…</td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table>
    <p class="sub" style="padding:12px 18px;margin:0">Chaque maillon = SHA-256(maillon précédent | horodatage | action | détails). Les 120 derniers événements sont affichés.</p>
  </div>
</div>

<?php pjc_foot(); ?>
