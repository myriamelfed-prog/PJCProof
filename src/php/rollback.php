<?php
/* ================================================================
   PJC — restauration des fichiers depuis une sauvegarde (rollback)
   Les migrations SQL ne sont PAS annulées (opération explicite).
   ================================================================ */
require __DIR__ . '/includes/bootstrap.php';

define('UPD_BACKUPS', __DIR__ . '/backups');

$error = '';
$okMsg = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (($_POST['pass'] ?? '') !== PJC_DEMO_PASS) {
        $error = "Mot de passe d'administration incorrect.";
    } else {
        $dir = basename((string) ($_POST['backup'] ?? ''));
        $bman = UPD_BACKUPS . '/' . $dir . '/backup_manifest.json';
        if ($dir === '' || !is_file($bman)) {
            $error = 'Sauvegarde introuvable.';
        } else {
            $info = json_decode((string) file_get_contents($bman), true);
            $n = 0;
            foreach ((array) ($info['fichiers'] ?? []) as $path) {
                $src = UPD_BACKUPS . '/' . $dir . '/files/' . $path;
                if (is_file($src)) {
                    @mkdir(dirname(__DIR__ . '/' . $path), 0775, true);
                    if (copy($src, __DIR__ . '/' . $path)) { $n++; }
                }
            }
            audit('RESTAURATION', "Fichiers restaurés depuis la sauvegarde {$dir} (v{$info['version_origine']}) — {$n} fichier(s)", 'administrateur', 'admin');
            $okMsg = "{$n} fichier(s) restauré(s) depuis « {$dir} » — version {$info['version_origine']} rétablie pour les fichiers concernés. Rechargez la page pour voir la version à jour.";
        }
    }
}

$backups = [];
foreach (array_reverse(glob(UPD_BACKUPS . '/*', GLOB_ONLYDIR) ?: []) as $d) {
    $bman = $d . '/backup_manifest.json';
    $info = is_file($bman) ? json_decode((string) file_get_contents($bman), true) : null;
    $backups[] = ['dir' => basename($d), 'info' => $info];
}
?>
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Restauration — PJC</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;800;900&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/style.css">
</head>
<body>
<header class="topbar">
  <div class="trico"></div>
  <div class="wrap topbar-in">
    <a class="brand" href="index.php"><span class="brand-mark">⚖</span><span class="brand-txt">PJC<span class="brand-dot">.</span><small>Pointage judiciaire contrôlé</small></span></a>
    <span class="mono" style="color:rgba(255,255,255,.6)">maintenance · v<?= h(PJC_VERSION) ?></span>
  </div>
</header>
<main class="wrap main" style="max-width:860px">
<h1 style="font-family:var(--font-d);font-weight:900;font-size:32px;text-transform:uppercase;color:var(--navy);margin:8px 0 4px">Restauration (rollback)</h1>
<p style="color:rgba(12,23,35,.65);margin-top:0">Chaque mise à jour sauvegarde les fichiers écrasés dans <code class="mono">backups/</code>. La restauration replace les fichiers d'origine ; les migrations SQL appliquées restent en base.</p>

<?php if ($error !== ''): ?><div class="flash err fadeup"><?= h($error) ?></div><?php endif; ?>
<?php if ($okMsg !== ''): ?><div class="flash ok fadeup"><?= h($okMsg) ?></div><?php endif; ?>

<div class="card fadeup">
  <div class="card-h"><h2><em>↺</em>Sauvegardes disponibles</h2><a class="btn btn-ghost btn-sm" href="update.php">← Mise à jour</a></div>
  <div class="card-b" style="padding:0 0 14px">
    <?php if (!$backups): ?>
      <p class="sub" style="padding:20px;margin:0">Aucune sauvegarde — aucune mise à jour n'a encore été appliquée.</p>
    <?php else: ?>
      <table class="tbl">
        <thead><tr><th>Sauvegarde</th><th>Version d'origine</th><th>Date</th><th>Fichiers</th><th></th></tr></thead>
        <tbody>
        <?php foreach ($backups as $b): ?>
          <tr>
            <td class="mono" style="font-weight:700;color:var(--royal)"><?= h($b['dir']) ?></td>
            <td class="mono">v<?= h($b['info']['version_origine'] ?? '?') ?></td>
            <td class="sub"><?= h($b['info']['date'] ?? '—') ?></td>
            <td class="sub"><?= count((array) ($b['info']['fichiers'] ?? [])) ?></td>
            <td>
              <form method="post" style="margin:0;display:flex;gap:8px;align-items:center">
                <input type="hidden" name="backup" value="<?= h($b['dir']) ?>">
                <input class="input" type="password" name="pass" placeholder="pjc2026" style="width:130px">
                <button class="btn btn-sm" type="submit" onclick="return confirm('Restaurer les fichiers de cette sauvegarde ?')">Restaurer</button>
              </form>
            </td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    <?php endif; ?>
  </div>
</div>
</main>
</body>
</html>
