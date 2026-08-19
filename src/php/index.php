<?php
/* ================================================================
   PJC — connexion multi-profils (démonstration)
   ================================================================ */
require __DIR__ . '/includes/bootstrap.php';

if (isset($_GET['logout'])) {
    if (isset($_SESSION['profil'])) {
        audit('DECONNEXION', 'Fin de session', null, $_SESSION['profil']);
    }
    session_destroy();
    header('Location: index.php');
    exit;
}

$err = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $profil = $_POST['profil'] ?? '';
    $pass   = $_POST['pass'] ?? '';
    $valid  = ['agent', 'greffe', 'admin', 'supervise'];
    if (!in_array($profil, $valid, true)) {
        $err = 'Profil inconnu.';
    } elseif (!defined('PJC_DEMO_PASS') || $pass !== PJC_DEMO_PASS) {
        $err = 'Mot de passe incorrect. (Astuce démo : pjc2026)';
    } else {
        if ($profil === 'supervise') {
            $pid = (int) ($_POST['personne_id'] ?? 0);
            if ($pid <= 0) {
                $err = 'Sélectionnez la personne concernée.';
            } else {
                $st = db()->prepare("SELECT * FROM personnes WHERE id = ?");
                $st->execute([$pid]);
                $p = $st->fetch();
                if ($p === false) {
                    $err = 'Personne introuvable.';
                } else {
                    $_SESSION['personne_id'] = $pid;
                    $_SESSION['user'] = $p['prenom'] . ' ' . $p['nom'];
                }
            }
        } else {
            $users = ['agent' => 'BRIG-0412 — A. MERCIER', 'greffe' => 'Greffe JLD — TJ Bordeaux', 'admin' => 'Administrateur PJC'];
            $_SESSION['user'] = $users[$profil];
        }
        if ($err === '') {
            $_SESSION['profil'] = $profil;
            unset($_SESSION['otp_ok']);
            audit('CONNEXION', 'Ouverture de session — profil ' . $profil);
            header('Location: ' . ['agent' => 'pointage.php', 'greffe' => 'greffe.php', 'admin' => 'admin.php', 'supervise' => 'espace.php'][$profil]);
            exit;
        }
    }
}

$personnes = [];
try {
    $personnes = db()->query("SELECT id, nom, prenom, dossier FROM personnes ORDER BY nom")->fetchAll();
} catch (Throwable $e) {
    $personnes = [];
}
?>
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connexion — PJC</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;800;900&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/style.css">
</head>
<body>
<header class="topbar">
  <div class="trico"></div>
  <div class="wrap topbar-in">
    <span class="brand"><span class="brand-mark">⚖</span><span class="brand-txt">PJC<span class="brand-dot">.</span><small>Pointage judiciaire contrôlé</small></span></span>
    <span class="mono" style="color:rgba(255,255,255,.6)">v1.0 — PHP / MySQL</span>
  </div>
</header>
<main class="wrap main" style="max-width:900px">
  <h1 style="font-family:var(--font-d);font-weight:900;font-size:38px;text-transform:uppercase;color:var(--navy);margin:10px 0 2px;letter-spacing:-.01em">Connexion</h1>
  <p style="color:rgba(12,23,35,.6);margin-top:0">Sélectionnez un profil de démonstration. Mot de passe commun : <code class="mono" style="background:#fff;border:1px solid var(--line);padding:2px 7px">pjc2026</code></p>

  <?php if ($err !== ''): ?><div class="flash err fadeup"><?= h($err) ?></div><?php endif; ?>
  <?php if (!$personnes): ?><div class="flash err fadeup">Base non initialisée — <a href="install.php">ouvrez l'installateur</a>.</div><?php endif; ?>

  <div class="detail-grid" style="grid-template-columns:1fr 1fr;gap:16px">
    <?php
    $cards = [
        ['agent', 'danger', 'Agent — Police / Gendarmerie', 'Terminal de pointage : recherche, OTP SMS ou e-mail, signature, scellement horodaté, récépissé (EX-TER-01 à 07).'],
        ['greffe', 'ink', 'Greffe', 'Consultation temps réel des pointages, filtres, signalements JLD/parquet, exports CSV et PDF (EX-GRE-01 à 05).'],
        ['supervise', 'royal', 'Personne contrôlée', 'Prochain pointage, calendrier des échéances, rappels J-1, attestations horodatées (EX-PPS-01 à 03).'],
        ['admin', 'warn', 'Administrateur', 'Comptes agents, sites, habilitations, journal d\u2019audit scellé et vérifiable (EX-ADM-01 à 03).'],
    ];
    foreach ($cards as [$key, $tone, $title, $desc]): ?>
    <form method="post" class="card fadeup" style="margin-bottom:0">
      <div class="card-h"><h2><span class="chip <?= h($tone) ?>" style="margin-right:10px"><?= h(strtoupper($key === 'supervise' ? 'supervisé' : $key)) ?></span><?= h($title) ?></h2></div>
      <div class="card-b">
        <p style="margin:0 0 14px;font-size:13px;color:rgba(12,23,35,.7);line-height:1.55"><?= h($desc) ?></p>
        <input type="hidden" name="profil" value="<?= h($key) ?>">
        <?php if ($key === 'supervise'): ?>
          <label class="lbl" for="pers">Personne concernée</label>
          <select class="input" id="pers" name="personne_id" style="margin-bottom:12px">
            <?php foreach ($personnes as $p): ?>
              <option value="<?= (int) $p['id'] ?>"><?= h($p['nom']) ?> <?= h($p['prenom']) ?> — <?= h($p['dossier']) ?></option>
            <?php endforeach; ?>
          </select>
        <?php endif; ?>
        <label class="lbl" for="pass-<?= h($key) ?>">Mot de passe</label>
        <input class="input" style="margin-bottom:14px" type="password" id="pass-<?= h($key) ?>" name="pass" value="pjc2026" required>
        <button class="btn" type="submit" style="width:100%;justify-content:center" <?= !$personnes ? 'disabled' : '' ?>>Se connecter</button>
      </div>
    </form>
    <?php endforeach; ?>
  </div>
</main>
</body>
</html>
