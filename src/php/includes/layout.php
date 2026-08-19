<?php
/* ================================================================
   PJC — gabarit HTML/CSS commun
   ================================================================ */

function pjc_head(string $title, string $active = ''): void
{
    $profil = $_SESSION['profil'] ?? null;
    $links  = [];
    if (in_array($profil, ['agent', 'admin'], true)) {
        $links['pointage.php'] = ['Terminal de pointage', 'pointage'];
        $links['upload.php'] = ['Espace documentaire', 'upload'];
    }
    if (in_array($profil, ['greffe', 'admin'], true)) {
        $links['greffe.php'] = ['Portail greffe', 'greffe'];
    }
    if ($profil === 'supervise') {
        $links['espace.php'] = ['Mon espace', 'espace'];
    }
    if ($profil === 'admin') {
        $links['admin.php'] = ['Administration', 'admin'];
    }
    ?><!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= h($title) ?> — PJC</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;800;900&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/style.css">
</head>
<body>
<header class="topbar no-print">
  <div class="trico"></div>
  <div class="wrap topbar-in">
    <a class="brand" href="index.php">
      <span class="brand-mark">⚖</span>
      <span class="brand-txt">PJC<span class="brand-dot">.</span><small>Pointage judiciaire contrôlé</small></span>
    </a>
    <nav class="nav">
      <?php foreach ($links as $href => [$label, $key]): ?>
        <a class="nav-btn <?= $active === $key ? 'on' : '' ?>" href="<?= h($href) ?>"><?= h($label) ?></a>
      <?php endforeach; ?>
      <?php if ($profil): ?>
        <a class="nav-btn logout" href="index.php?logout=1">Quitter</a>
      <?php endif; ?>
    </nav>
    <div class="horloge">
      <span id="h-time">--:--:--</span>
      <small id="h-date">…</small>
    </div>
  </div>
  <?php if ($profil): ?>
  <div class="profil-strip">
    <div class="wrap profil-in">
      <span class="profil-badge profil-<?= h($profil) ?>"><?= h(strtoupper($profil === 'supervise' ? 'supervisé' : $profil)) ?></span>
      <span class="profil-user"><?= h(current_user()) ?></span>
      <span class="demo-chip">Démonstration — données fictives</span>
    </div>
  </div>
  <?php endif; ?>
</header>
<main class="wrap main">
<script>
(function () {
  function tick() {
    var d = new Date();
    var t = document.getElementById('h-time');
    var dd = document.getElementById('h-date');
    if (t) t.textContent = d.toLocaleTimeString('fr-FR');
    if (dd) dd.textContent = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  tick(); setInterval(tick, 1000);
})();
</script>
<?php
}

function pjc_foot(): void
{
    ?>
</main>
<footer class="foot no-print">
  <div class="trico"></div>
  <div class="wrap foot-in">
    <span class="foot-brand">PJC — Pointage judiciaire contrôlé</span>
    <span>Art. 138 & 142-7 CPP · pack PHP/MySQL de démonstration — sans valeur légale</span>
    <span class="mono" style="font-size:10.5px;opacity:.75">v<?= h(current_version()) ?> · <a href="update.php" style="color:inherit">mises à jour</a></span>
  </div>
</footer>
</body>
</html>
<?php
}
