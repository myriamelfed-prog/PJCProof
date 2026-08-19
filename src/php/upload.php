<?php
/* ================================================================
   PJC — espace documentaire (EX-TER-08)
   Téléversement des documents du contrôle judiciaire dans
   l'espace de la personne qui doit pointer.
   ================================================================ */
require __DIR__ . '/includes/bootstrap.php';
require __DIR__ . '/includes/layout.php';
require_login('agent', 'admin');

$db = db();
$flash = null;
$pid = (int) ($_GET['pid'] ?? ($_POST['personne_id'] ?? 0));

/* ------------------------------ actions ----------------------------- */
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $act = $_POST['act'] ?? 'upload';

    if ($act === 'supprimer') {
        $id = (int) ($_POST['doc_id'] ?? 0);
        $st = $db->prepare("SELECT chemin, nom_fichier, personne_id FROM documents WHERE id = ?");
        $st->execute([$id]);
        $doc = $st->fetch();
        if ($doc) {
            @unlink(__DIR__ . '/uploads/' . basename($doc['chemin']));
            $db->prepare("DELETE FROM documents WHERE id = ?")->execute([$id]);
            audit('DOCUMENT_SUPPRIME', '« ' . $doc['nom_fichier'] . ' » retiré de l\'espace documentaire', null, 'agent');
            $flash = ['ok', 'Document supprimé.'];
            $pid = (int) $doc['personne_id'];
        }
    } else {
        /* téléversement */
        $type = $_POST['type'] ?? 'Autre pièce de procédure';
        $updir = __DIR__ . '/uploads';
        if (!is_dir($updir)) { mkdir($updir, 0775, true); }

        $fichiers = $_FILES['fichiers'] ?? null;
        $n = $fichiers ? (is_array($fichiers['name']) ? count($fichiers['name']) : 1) : 0;
        $okN = 0; $err = [];
        $ins = $db->prepare("INSERT INTO documents (personne_id, nom_fichier, type, taille, chemin, empreinte, uploade_par, date_iso)
                             VALUES (?,?,?,?,?,?,?,?)");
        for ($i = 0; $i < $n; $i++) {
            $nom  = is_array($fichiers['name']) ? $fichiers['name'][$i] : $fichiers['name'];
            $tmp  = is_array($fichiers['tmp_name']) ? $fichiers['tmp_name'][$i] : $fichiers['tmp_name'];
            $taille = is_array($fichiers['size']) ? (int) $fichiers['size'][$i] : (int) $fichiers['size'];
            $codeErr = is_array($fichiers['error']) ? $fichiers['error'][$i] : $fichiers['error'];

            if ($codeErr !== UPLOAD_ERR_OK || !is_uploaded_file($tmp)) { $err[] = $nom . ' (erreur d\'envoi)'; continue; }
            $ext = strtolower(pathinfo($nom, PATHINFO_EXTENSION));
            if (!in_array($ext, ['pdf', 'jpg', 'jpeg', 'png'], true)) { $err[] = $nom . ' (format refusé — pdf, jpg ou png)'; continue; }
            if ($taille > 5 * 1024 * 1024) { $err[] = $nom . ' (> 5 Mo)'; continue; }

            $stock = date('Ymd-His') . '-' . uniqid() . '.' . $ext;
            if (!move_uploaded_file($tmp, $updir . '/' . $stock)) { $err[] = $nom . ' (écriture impossible)'; continue; }

            $empreinte = hash_file('sha256', $updir . '/' . $stock);
            $ins->execute([$pid, $nom, $type, $taille, $stock, $empreinte, current_user(), now()]);
            audit('DOCUMENT_UPLOADE', '« ' . $nom . ' » (' . $type . ') déposé pour la personne #' . $pid . ' — empreinte ' . substr($empreinte, 0, 12) . '…', null, 'agent');
            $okN++;
        }
        if ($okN > 0) { $flash = ['ok', $okN . ' document(s) téléversé(s) et scellé(s) (empreinte SHA-256).']; }
        if ($err) { $flash = [$okN ? 'ok' : 'err', implode(' · ', $err) . ($okN ? ' — autres fichiers enregistrés.' : '')]; }
    }
    if (!empty($_POST['return'])) {
        header('Location: pointage.php');
        exit;
    }
    header('Location: upload.php' . ($pid ? '?pid=' . $pid : ''));
    exit;
}

/* ------------------------------ affichage --------------------------- */
$pers = $db->query("SELECT id, nom, prenom, dossier FROM personnes ORDER BY nom")->fetchAll();
$docs = [];
if ($pid > 0) {
    $st = $db->prepare("SELECT * FROM documents WHERE personne_id = ? ORDER BY id DESC");
    $st->execute([$pid]);
    $docs = $st->fetchAll();
}
$types = ['Ordonnance de contrôle judiciaire', "Pièce d'identité", 'Justificatif de domicile', 'Notification de droits', 'Autre pièce de procédure'];

function fmt_taille(int $o): string
{
    return $o >= 1048576 ? number_format($o / 1048576, 1) . ' Mo' : max(1, (int) round($o / 1024)) . ' Ko';
}

pjc_head('Espace documentaire', 'upload');
?>

<?php if ($flash): ?>
  <div class="flash <?= h($flash[0]) ?> fadeup"><?= h($flash[1]) ?></div>
<?php endif; ?>

<div class="card-h" style="background:#fff;border:1px solid var(--line);margin-bottom:18px">
  <h2><em>⇪</em>Espace documentaire — documents du contrôle judiciaire (EX-TER-08)</h2>
  <a class="btn btn-ghost btn-sm" href="pointage.php">← Retour au terminal</a>
</div>

<div class="detail-grid">
  <form method="post" enctype="multipart/form-data" class="card fadeup">
    <input type="hidden" name="act" value="upload">
    <div class="card-h"><h2><em>01</em>Téléverser des pièces</h2></div>
    <div class="card-b">
      <label class="lbl" for="personne_id">Personne contrôlée</label>
      <select class="input" id="personne_id" name="personne_id" onchange="this.form.submit()">
        <option value="">— Choisir —</option>
        <?php foreach ($pers as $pp): ?>
          <option value="<?= (int) $pp['id'] ?>" <?= $pid === (int) $pp['id'] ? 'selected' : '' ?>><?= h($pp['nom'] . ' ' . $pp['prenom'] . ' — ' . $pp['dossier']) ?></option>
        <?php endforeach; ?>
      </select>

      <label class="lbl" for="type">Type de pièce</label>
      <select class="input" id="type" name="type">
        <?php foreach ($types as $t): ?><option><?= h($t) ?></option><?php endforeach; ?>
      </select>

      <label class="lbl" for="fichiers">Fichiers (pdf, jpg, png — 5 Mo max. par fichier, sélection multiple)</label>
      <input class="input" type="file" id="fichiers" name="fichiers[]" multiple accept=".pdf,.jpg,.jpeg,.png">

      <button class="btn btn-red" type="submit" style="margin-top:16px" <?= $pid ? '' : 'disabled' ?>>Téléverser & sceller (empreinte SHA-256)</button>
      <p class="sub" style="margin:12px 0 0">Chaque fichier est stocké dans <code>uploads/</code>, son empreinte est inscrite au journal d'audit. Formats autorisés : PDF, JPG, PNG.</p>
    </div>
  </form>

  <div class="card fadeup">
    <div class="card-h"><h2><em>02</em>Documents déposés</h2><span class="chip ink"><?= count($docs) ?> pièce(s)</span></div>
    <div class="card-b" style="padding:0 0 10px">
      <?php if ($pid === 0): ?>
        <p class="sub" style="padding:24px 18px;margin:0;text-align:center">Sélectionnez une personne pour afficher son espace documentaire.</p>
      <?php elseif (!$docs): ?>
        <p class="sub" style="padding:24px 18px;margin:0;text-align:center">Aucun document déposé pour cette personne.</p>
      <?php else: ?>
        <table class="tbl">
          <thead><tr><th>Fichier</th><th>Type</th><th>Taille</th><th>Empreinte</th><th>Déposé le</th><th></th></tr></thead>
          <tbody>
          <?php foreach ($docs as $d): ?>
            <tr>
              <td><a class="mono" style="font-weight:700;color:var(--royal)" href="uploads/<?= h(basename($d['chemin'])) ?>" target="_blank" rel="noopener"><?= h($d['nom_fichier']) ?></a></td>
              <td class="sub"><?= h($d['type']) ?></td>
              <td class="sub"><?= fmt_taille((int) $d['taille']) ?></td>
              <td class="mono" style="font-size:10.5px;color:var(--royal)"><?= h(substr($d['empreinte'], 0, 12)) ?>…</td>
              <td class="sub" style="white-space:nowrap"><?= h(fmt_datetime($d['date_iso'])) ?><br><?= h($d['uploade_par']) ?></td>
              <td>
                <form method="post" style="margin:0">
                  <input type="hidden" name="act" value="supprimer">
                  <input type="hidden" name="doc_id" value="<?= (int) $d['id'] ?>">
                  <button class="btn btn-ghost btn-sm" type="submit" onclick="return confirm('Supprimer ce document ?')">Supprimer</button>
                </form>
              </td>
            </tr>
          <?php endforeach; ?>
          </tbody>
        </table>
      <?php endif; ?>
    </div>
  </div>
</div>

<?php pjc_foot(); ?>
