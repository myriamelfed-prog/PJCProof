<?php
/* ================================================================
   PJC — mise à jour par paquet auto-installable
   Flux : dépôt du paquet (.zip) → vérifications (empreintes,
   versions) → sauvegarde des fichiers → migrations SQL →
   application → audit. Toute erreur pendant l'application
   déclenche la restauration automatique des fichiers.
   ================================================================ */
require __DIR__ . '/includes/bootstrap.php';

$installOk = file_exists(__DIR__ . '/config.inc.php');

$error    = '';
$dryRun   = null;  // ['checks' => [...], 'manifest' => [...]]
$result   = null;  // ['version' => ..., 'backup' => ..., 'migrations' => [...], 'fichiers' => n]

define('UPD_BACKUPS', __DIR__ . '/backups');

/* ------------------------- vérifications ------------------------- */

/** @return array{checks: array<int, array{0:string,1:bool,2:string}>, ok: bool, manifest: ?array, tmp: string, prefix: string} */
function upd_verify(string $tmpZip): array
{
    $checks = [];
    $add = function (string $label, bool $ok, string $info = '') use (&$checks): void {
        $checks[] = [$label, $ok, $info];
    };

    if (!class_exists('ZipArchive')) {
        $add("Extension PHP « zip »", false, "Indisponible — activez php_zip (défaut sous XAMPP).");
        return ['checks' => $checks, 'ok' => false, 'manifest' => null, 'tmp' => '', 'prefix' => ''];
    }
    $add("Extension PHP « zip »", true);

    $zip = new ZipArchive();
    if ($zip->open($tmpZip) !== true) {
        $add("Ouverture du paquet", false, "Archive ZIP illisible ou corrompue.");
        return ['checks' => $checks, 'ok' => false, 'manifest' => null, 'tmp' => '', 'prefix' => ''];
    }
    $add("Ouverture du paquet", true, $zip->numFiles . " entrées");

    $tmp = sys_get_temp_dir() . '/pjc-upd-' . uniqid();
    mkdir($tmp);
    $zip->extractTo($tmp);
    $zip->close();

    /* localisation du manifeste (racine ou sous-dossier unique) */
    $prefix = '';
    if (is_file($tmp . '/update.manifest.json')) {
        $manifestFile = $tmp . '/update.manifest.json';
    } else {
        $manifestFile = null;
        foreach (glob($tmp . '/*/update.manifest.json') ?: [] as $cand) {
            $manifestFile = $cand;
            $prefix = basename(dirname($cand)) . '/';
            break;
        }
        if ($manifestFile === null) {
            $add("Manifeste update.manifest.json", false, "Introuvable à la racine du paquet.");
            return ['checks' => $checks, 'ok' => false, 'manifest' => null, 'tmp' => $tmp, 'prefix' => ''];
        }
    }
    $manifest = json_decode((string) file_get_contents($manifestFile), true);
    if (!is_array($manifest) || empty($manifest['version']) || empty($manifest['files'])) {
        $add("Manifeste valide", false, "Champs requis : version, min_current, migrations, files{chemin:sha256}.");
        return ['checks' => $checks, 'ok' => false, 'manifest' => null, 'tmp' => $tmp, 'prefix' => $prefix];
    }
    $add("Manifeste valide", true, "v" . $manifest['version'] . ($prefix !== '' ? " (dossier {$prefix})" : ''));

    $add("Version minimale requise", version_compare(PJC_VERSION, (string) $manifest['min_current'], '>='),
        "installée " . PJC_VERSION . " · requise ≥ " . $manifest['min_current']);
    $add("Version cible supérieure", version_compare((string) $manifest['version'], PJC_VERSION, '>'),
        PJC_VERSION . " → " . $manifest['version']);

    /* empreintes SHA-256 de chaque fichier annoncé */
    $bad = 0;
    foreach ((array) $manifest['files'] as $path => $sha) {
        $src = $tmp . '/' . $prefix . $path;
        if (!is_file($src)) { $add("Fichier « {$path} »", false, "Absent du paquet."); $bad++; continue; }
        $ok = hash_equals((string) $sha, hash_file('sha256', $src));
        $add("Empreinte « {$path} »", $ok, substr($sha, 0, 16) . "…");
        if (!$ok) { $bad++; }
    }

    /* migrations annoncées présentes */
    $migs = (array) ($manifest['migrations'] ?? []);
    sort($migs);
    foreach ($migs as $m) {
        $add("Migration « " . basename($m) . " »", is_file($tmp . '/' . $prefix . $m));
    }

    $ok = $bad === 0 && version_compare(PJC_VERSION, (string) $manifest['min_current'], '>=')
        && version_compare((string) $manifest['version'], PJC_VERSION, '>');
    foreach ($checks as $c) { if (!$c[1]) { $ok = false; } }
    return ['checks' => $checks, 'ok' => $ok, 'manifest' => $manifest, 'tmp' => $tmp, 'prefix' => $prefix];
}

/* --------------------------- application -------------------------- */

function upd_apply(array $v): array
{
    $manifest = $v['manifest'];
    $tmp      = $v['tmp'];
    $prefix   = $v['prefix'];
    $files    = array_keys((array) $manifest['files']);

    /* 1 — sauvegarde des fichiers écrasés */
    $stamp  = date('Y-m-d_H-i-s');
    $bdir   = UPD_BACKUPS . '/' . $stamp . '_v' . PJC_VERSION;
    mkdir($bdir . '/files', 0775, true);
    $saved = [];
    foreach ($files as $path) {
        if (is_file(__DIR__ . '/' . $path)) {
            $dest = $bdir . '/files/' . $path;
            @mkdir(dirname($dest), 0775, true);
            copy(__DIR__ . '/' . $path, $dest);
            $saved[] = $path;
        }
    }
    file_put_contents($bdir . '/backup_manifest.json', json_encode([
        'version_origine' => PJC_VERSION,
        'version_cible'   => $manifest['version'],
        'date'            => now(),
        'fichiers'        => $saved,
    ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));

    /* 2 — table des migrations + application */
    db()->exec("CREATE TABLE IF NOT EXISTS migrations_appliquees (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nom VARCHAR(140) NOT NULL UNIQUE,
        version VARCHAR(20) NOT NULL,
        appliquee_le DATETIME NOT NULL
    ) ENGINE=InnoDB");

    $migs = (array) ($manifest['migrations'] ?? []);
    sort($migs);
    $done = [];
    $st = db()->prepare("SELECT nom FROM migrations_appliquees WHERE nom = ?");
    $ins = db()->prepare("INSERT INTO migrations_appliquees (nom, version, appliquee_le) VALUES (?,?,?)");
    try {
        foreach ($migs as $m) {
            $nom = basename($m);
            $st->execute([$nom]);
            if ($st->fetch() !== false) { $done[] = $nom . ' (déjà appliquée)'; continue; }
            $sql = (string) file_get_contents($tmp . '/' . $prefix . $m);
            foreach (preg_split('/;\s*(?:\r?\n|$)/', $sql) as $stmt) {
                $stmt = trim($stmt);
                if ($stmt !== '' && !preg_match('/^--/', $stmt)) {
                    db()->exec($stmt);
                }
            }
            $ins->execute([$nom, (string) $manifest['version'], now()]);
            $done[] = $nom;
        }

        /* 3 — remplacement des fichiers */
        foreach ($files as $path) {
            $dest = __DIR__ . '/' . $path;
            @mkdir(dirname($dest), 0775, true);
            if (!copy($tmp . '/' . $prefix . $path, $dest)) {
                throw new RuntimeException("Copie impossible : {$path}");
            }
        }
    } catch (Throwable $e) {
        /* restauration automatique des fichiers sauvegardés */
        foreach ($saved as $path) {
            @copy($bdir . '/files/' . $path, __DIR__ . '/' . $path);
        }
        throw new RuntimeException('Mise à jour interrompue, fichiers restaurés depuis la sauvegarde — ' . $e->getMessage());
    }

    audit(
        'MISE_A_JOUR',
        'Passage ' . PJC_VERSION . ' → ' . $manifest['version'] . ' — ' . count($files) . ' fichier(s), '
        . count($done) . ' migration(s), sauvegarde ' . basename($bdir),
        'administrateur',
        'admin'
    );
    return [
        'version'    => $manifest['version'],
        'backup'     => basename($bdir),
        'migrations' => $done,
        'fichiers'   => count($files),
        'titre'      => (string) ($manifest['titre'] ?? ''),
        'notes'      => (array) ($manifest['notes'] ?? []),
    ];
}

/* ------------------------------ POST ------------------------------ */

if ($installOk && $_SERVER['REQUEST_METHOD'] === 'POST') {
    if (($_POST['pass'] ?? '') !== PJC_DEMO_PASS) {
        $error = "Mot de passe d'administration incorrect.";
    } elseif (empty($_FILES['paquet']['tmp_name']) || ($_FILES['paquet']['error'] ?? 1) !== UPLOAD_ERR_OK) {
        $error = 'Aucun paquet reçu — sélectionnez le fichier .zip de mise à jour.';
    } else {
        $v = upd_verify($_FILES['paquet']['tmp_name']);
        if (isset($_POST['verifier'])) {
            $dryRun = $v;
        } elseif (!$v['ok']) {
            $error = 'Vérifications échouées — corrigez le paquet (détail ci-dessous via « Vérifier »).';
            $dryRun = $v;
        } else {
            try {
                $result = upd_apply($v);
            } catch (Throwable $e) {
                $error = $e->getMessage();
            }
        }
    }
}

/* --------------------------- informations -------------------------- */

$lastBackup = null;
if (is_dir(UPD_BACKUPS)) {
    $dirs = glob(UPD_BACKUPS . '/*', GLOB_ONLYDIR) ?: [];
    rsort($dirs);
    if ($dirs) { $lastBackup = basename($dirs[0]); }
}
$migsAppl = [];
if ($installOk) {
    try {
        $migsAppl = db()->query("SELECT nom, version, appliquee_le FROM migrations_appliquees ORDER BY id")->fetchAll();
    } catch (Throwable $e) { /* table absente avant première mise à jour */ }
}
?>
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mise à jour — PJC v<?= h(PJC_VERSION) ?></title>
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
<main class="wrap main" style="max-width:900px">

<?php if (!$installOk): ?>
  <div class="flash err fadeup"><b>Application non installée.</b> Exécutez d'abord <a href="install.php">install.php</a> — la mise à jour nécessite une base existante.</div>
<?php endif; ?>

<h1 style="font-family:var(--font-d);font-weight:900;font-size:32px;text-transform:uppercase;color:var(--navy);margin:8px 0 4px">Mise à jour du système</h1>
<p style="color:rgba(12,23,35,.65);margin-top:0">Paquet auto-installable : vérification des empreintes → sauvegarde → migrations SQL → application → audit. Restauration automatique des fichiers en cas d'échec.</p>

<?php if ($error !== ''): ?><div class="flash err fadeup"><b>Échec :</b> <?= h($error) ?></div><?php endif; ?>

<?php if ($result !== null): ?>
  <div class="flash ok fadeup"><b>Mise à jour appliquée.</b> PJC <?= h(PJC_VERSION) ?> → <b>v<?= h($result['version']) ?></b> — <?= (int) $result['fichiers'] ?> fichier(s), <?= count($result['migrations']) ?> migration(s). Sauvegarde : <code class="mono"><?= h($result['backup']) ?></code>. Opération inscrite au journal d'audit.</div>
  <div class="card fadeup">
    <div class="card-h"><h2><em>✓</em><?= h($result['titre'] !== '' ? $result['titre'] : 'Notes de version') ?></h2><a class="btn btn-sm" href="index.php">Retour à l'application</a></div>
    <div class="card-b">
      <ul style="margin:0 0 12px;padding-left:20px;line-height:1.9">
        <?php foreach ($result['notes'] as $nt): ?><li><?= h($nt) ?></li><?php endforeach; ?>
        <?php foreach ($result['migrations'] as $mg): ?><li class="mono" style="font-size:13px">migration : <?= h($mg) ?></li><?php endforeach; ?>
      </ul>
      <p class="sub" style="margin:0">En cas d'anomalie : <a href="rollback.php">rollback.php</a> restaure les fichiers de la sauvegarde <code class="mono"><?= h($result['backup']) ?></code>.</p>
    </div>
  </div>
<?php endif; ?>

<?php if ($dryRun !== null): ?>
  <div class="card fadeup">
    <div class="card-h"><h2><em>◎</em>Vérification du paquet (à blanc — rien n'a été modifié)</h2>
      <span class="chip <?= $dryRun['ok'] ? 'ok' : 'danger' ?>"><?= $dryRun['ok'] ? 'Prêt à installer' : 'Paquet refusé' ?></span></div>
    <div class="card-b" style="padding:0 0 12px">
      <table class="tbl">
        <thead><tr><th style="width:44%">Contrôle</th><th style="width:14%">Résultat</th><th>Détail</th></tr></thead>
        <tbody>
        <?php foreach ($dryRun['checks'] as [$label, $ok, $info]): ?>
          <tr><td><?= h($label) ?></td><td><?= $ok ? '<span class="chip ok">OK</span>' : '<span class="chip danger">Échec</span>' ?></td><td class="sub"><?= h($info) ?></td></tr>
        <?php endforeach; ?>
        </tbody>
      </table>
      <?php if ($dryRun['ok'] && $dryRun['manifest']): ?>
        <p class="sub" style="padding:12px 18px 0;margin:0"><b><?= h($dryRun['manifest']['titre'] ?? 'Paquet v' . $dryRun['manifest']['version']) ?></b>
          <?php foreach ((array) ($dryRun['manifest']['notes'] ?? []) as $nt): ?><br>· <?= h($nt) ?><?php endforeach; ?></p>
        <p class="sub" style="padding:6px 18px 0;margin:0">Pour installer, redéposez le même paquet ci-dessous et choisissez « Installer la mise à jour ».</p>
      <?php endif; ?>
    </div>
  </div>
<?php endif; ?>

<div class="detail-grid">
  <form method="post" enctype="multipart/form-data" class="card fadeup">
    <div class="card-h"><h2><em>⇪</em>Déposer un paquet</h2><span class="chip royal">v<?= h(PJC_VERSION) ?> installée</span></div>
    <div class="card-b">
      <?php if (!$installOk): ?><p class="sub" style="margin:0 0 12px;color:var(--danger)">Installation préalable requise.</p><?php endif; ?>
      <label class="lbl" for="paquet">Paquet de mise à jour (.zip avec update.manifest.json)</label>
      <input class="input" type="file" id="paquet" name="paquet" accept=".zip,application/zip" <?= $installOk ? '' : 'disabled' ?>>
      <label class="lbl" for="pass" style="margin-top:12px">Mot de passe d'administration</label>
      <input class="input" type="password" id="pass" name="pass" placeholder="pjc2026" autocomplete="current-password" <?= $installOk ? '' : 'disabled' ?>>
      <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap">
        <button class="btn" type="submit" name="verifier" value="1" <?= $installOk ? '' : 'disabled' ?>>◎ Vérifier (à blanc)</button>
        <button class="btn btn-red" type="submit" name="installer" value="1" <?= $installOk ? '' : 'disabled' ?>>⚡ Installer la mise à jour</button>
      </div>
      <p class="sub" style="margin:12px 0 0">Un paquet se génère depuis l'application web (onglet « Version PHP ») ou à la main : <code>update.manifest.json</code> + fichiers + <code>migrations/</code>.</p>
    </div>
  </form>

  <div>
    <div class="card fadeup">
      <div class="card-h"><h2><em>i</em>État du système</h2><a class="btn btn-ghost btn-sm" href="rollback.php">Restaurations…</a></div>
      <div class="card-b">
        <dl style="margin:0;line-height:2">
          <dt class="lbl" style="display:inline">Version installée</dt><dd style="display:inline"> <b class="mono">v<?= h(PJC_VERSION) ?></b> (<?= h(defined('PJC_VERSION_DATE') ? PJC_VERSION_DATE : '—') ?>)</dd><br>
          <dt class="lbl" style="display:inline">Dernière sauvegarde</dt><dd style="display:inline"> <span class="mono"><?= h($lastBackup ?? 'aucune') ?></span></dd>
        </dl>
        <p class="lbl" style="margin-top:12px">Migrations appliquées</p>
        <?php if ($migsAppl): ?>
          <table class="tbl"><thead><tr><th>Script</th><th>Version</th><th>Date</th></tr></thead><tbody>
          <?php foreach ($migsAppl as $m): ?>
            <tr><td class="mono"><?= h($m['nom']) ?></td><td class="mono"><?= h($m['version']) ?></td><td class="sub"><?= h(fmt_datetime($m['appliquee_le'])) ?></td></tr>
          <?php endforeach; ?>
          </tbody></table>
        <?php else: ?><p class="sub" style="margin:0">Aucune — schéma de base issu d'install.php.</p><?php endif; ?>
      </div>
    </div>
  </div>
</div>
</main>
</body>
</html>
