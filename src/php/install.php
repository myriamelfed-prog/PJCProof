<?php
/* ================================================================
   PJC — installateur automatique (schéma + données de démo)
   ================================================================ */
require __DIR__ . '/includes/bootstrap.php';

$done = false;
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $host = trim($_POST['host'] ?? 'localhost');
    $user = trim($_POST['user'] ?? 'root');
    $pass = $_POST['pass'] ?? '';
    $name = trim($_POST['dbname'] ?? 'pjc_demo');
    $wipe = isset($_POST['wipe']);
    try {
        $pdo = new PDO("mysql:host={$host};charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $pdo->exec("CREATE DATABASE IF NOT EXISTS `{$name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        $pdo->exec("USE `{$name}`");

        $drop = ['audit', 'habilitations', 'sites', 'signalements', 'otp_codes', 'pointages', 'personnes', 'agents'];
        foreach ($drop as $t) {
            $pdo->exec("DROP TABLE IF EXISTS `{$t}`");
        }

        $schema = [
            "CREATE TABLE agents (
                id INT AUTO_INCREMENT PRIMARY KEY,
                badge VARCHAR(20) NOT NULL UNIQUE,
                nom VARCHAR(80) NOT NULL,
                grade VARCHAR(40) NOT NULL,
                site VARCHAR(140) NOT NULL,
                actif TINYINT(1) NOT NULL DEFAULT 1,
                revue VARCHAR(12) DEFAULT NULL
            ) ENGINE=InnoDB",
            "CREATE TABLE personnes (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nom VARCHAR(60) NOT NULL,
                prenom VARCHAR(60) NOT NULL,
                naissance VARCHAR(12) NOT NULL,
                dossier VARCHAR(20) NOT NULL UNIQUE,
                juge VARCHAR(90) NOT NULL,
                freq_label VARCHAR(60) NOT NULL,
                freq_jours INT NOT NULL DEFAULT 7,
                tel VARCHAR(20) NOT NULL,
                email VARCHAR(90) NOT NULL,
                obligations TEXT NOT NULL
            ) ENGINE=InnoDB",
            "CREATE TABLE pointages (
                id INT AUTO_INCREMENT PRIMARY KEY,
                ref VARCHAR(20) NOT NULL UNIQUE,
                personne_id INT NOT NULL,
                agent VARCHAR(60) NOT NULL,
                lieu VARCHAR(140) NOT NULL,
                canal VARCHAR(6) NOT NULL,
                date_iso DATETIME NOT NULL,
                hash CHAR(64) NOT NULL,
                signature LONGTEXT NOT NULL,
                statut VARCHAR(12) NOT NULL DEFAULT 'Validé',
                hors_ligne TINYINT(1) NOT NULL DEFAULT 0,
                INDEX idx_pers (personne_id),
                INDEX idx_date (date_iso)
            ) ENGINE=InnoDB",
            "CREATE TABLE otp_codes (
                id INT AUTO_INCREMENT PRIMARY KEY,
                personne_id INT NOT NULL,
                code CHAR(6) NOT NULL,
                canal VARCHAR(6) NOT NULL,
                expires_at DATETIME NOT NULL,
                tentatives INT NOT NULL DEFAULT 0,
                used TINYINT(1) NOT NULL DEFAULT 0,
                created_at DATETIME NOT NULL
            ) ENGINE=InnoDB",
            "CREATE TABLE signalements (
                id INT AUTO_INCREMENT PRIMARY KEY,
                personne_id INT NOT NULL,
                motif VARCHAR(255) NOT NULL,
                cree_par VARCHAR(60) NOT NULL,
                etat VARCHAR(20) NOT NULL DEFAULT 'En attente',
                cree_le DATETIME NOT NULL,
                transmis_le DATETIME DEFAULT NULL,
                acquitte_le DATETIME DEFAULT NULL,
                ref_acquit VARCHAR(20) DEFAULT NULL
            ) ENGINE=InnoDB",
            "CREATE TABLE audit (
                id INT AUTO_INCREMENT PRIMARY KEY,
                ts DATETIME NOT NULL,
                action VARCHAR(40) NOT NULL,
                details TEXT NOT NULL,
                acteur VARCHAR(60) NOT NULL,
                profil VARCHAR(20) NOT NULL,
                hash_prev CHAR(64) NOT NULL,
                hash CHAR(64) NOT NULL
            ) ENGINE=InnoDB",
            "CREATE TABLE sites (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nom VARCHAR(140) NOT NULL,
                type VARCHAR(20) NOT NULL,
                ressort VARCHAR(60) NOT NULL,
                actif TINYINT(1) NOT NULL DEFAULT 1
            ) ENGINE=InnoDB",
            "CREATE TABLE habilitations (
                compte VARCHAR(20) NOT NULL PRIMARY KEY,
                terminal TINYINT(1) NOT NULL DEFAULT 0,
                greffe TINYINT(1) NOT NULL DEFAULT 0,
                export_csv TINYINT(1) NOT NULL DEFAULT 0,
                signalement TINYINT(1) NOT NULL DEFAULT 0
            ) ENGINE=InnoDB",
            "CREATE TABLE documents (
                id INT AUTO_INCREMENT PRIMARY KEY,
                personne_id INT NOT NULL,
                nom_fichier VARCHAR(160) NOT NULL,
                type VARCHAR(80) NOT NULL,
                taille INT NOT NULL DEFAULT 0,
                chemin VARCHAR(220) NOT NULL,
                empreinte CHAR(64) NOT NULL,
                uploade_par VARCHAR(60) NOT NULL,
                date_iso DATETIME NOT NULL,
                INDEX idx_pers (personne_id)
            ) ENGINE=InnoDB",
            "CREATE TABLE enrolements (
                personne_id INT NOT NULL PRIMARY KEY,
                tel_ok TINYINT(1) NOT NULL DEFAULT 0,
                mail_ok TINYINT(1) NOT NULL DEFAULT 0,
                sig_type VARCHAR(12) DEFAULT NULL,
                sig_data LONGTEXT NULL,
                cree_le DATETIME NOT NULL
            ) ENGINE=InnoDB",
        ];
        foreach ($schema as $sql) {
            $pdo->exec($sql);
        }

        /* ------------------------- seeds ------------------------- */
        $agents = [
            ['BRIG-0412', 'A. MERCIER', 'Brigadier', 'Commissariat central de Bordeaux', 1, '12/01/2026'],
            ['GAV-0451', 'L. FONTAINE', 'GAV', 'Commissariat central de Bordeaux', 1, null],
            ['ADJ-0233', 'S. KACI', 'Adjudant', 'Brigade de gendarmerie de Libourne', 1, null],
            ['GPX-0987', 'C. VERDIER', 'Gardien de la paix', 'Commissariat de Mérignac', 0, null],
        ];
        $stA = $pdo->prepare("INSERT INTO agents (badge, nom, grade, site, actif, revue) VALUES (?,?,?,?,?,?)");
        foreach ($agents as $a) {
            $stA->execute($a);
        }

        $pers = [
            ['BENALI', 'Karim', '14/03/1991', 'CJ-2025-01431', 'Mme LAVIGNE — JLD, TJ Bordeaux', 'Hebdomadaire · lundi', 7, '06 42 18 77 09', 'k.benali91@messagerie.fr',
             "Pointage hebdomadaire — lundi, 09h00 à 18h00|Interdiction de paraître sur la commune de Mérignac|Interdiction d'entrer en contact avec les parties civiles"],
            ['MARCHAND', 'Sophie', '02/11/1985', 'CJ-2025-01392', 'M. PEYRAT — JLD, TJ Bordeaux', 'Hebdomadaire · jeudi', 7, '07 81 55 20 41', 's.marchand@boitemail.fr',
             "Pointage hebdomadaire — jeudi, 09h00 à 18h00|Obligation de soins — justificatif mensuel au greffe"],
            ['DUVAL', 'Tony', '27/06/1994', 'CJ-2024-00877', 'Mme LAVIGNE — JLD, TJ Bordeaux', 'Bi-hebdomadaire · mar. & ven.', 3, '06 09 74 31 58', 'tony.duval@messagerie.fr',
             "Pointage deux fois par semaine — mardi et vendredi|Interdiction de détenir une arme|Interdiction de sortie du département de la Gironde"],
            ['EL FASSI', 'Nadia', '19/09/1988', 'CJ-2025-01510', 'M. ROUANET — JLD, TJ Bordeaux', 'Hebdomadaire · mercredi', 7, '07 45 02 88 63', 'n.elfassi@boitemail.fr',
             "Pointage hebdomadaire — mercredi, 09h00 à 18h00|Interdiction d'exercer l'activité de commerce ambulant"],
            ['ROUX', 'Julien', '05/01/1999', 'CJ-2026-00064', 'M. PEYRAT — JLD, TJ Bordeaux', 'Hebdomadaire · samedi', 7, '06 77 30 12 95', 'j.roux99@messagerie.fr',
             "Pointage hebdomadaire — samedi, 09h00 à 18h00|Interdiction de conduire tout véhicule à moteur|Interdiction de contact avec M. B. et consorts"],
            ['DIALLO', 'Awa', '30/04/1992', 'CJ-2025-01118', 'Mme LAVIGNE — JLD, TJ Bordeaux', 'Bimensuel · 1er & 15', 14, '07 12 66 40 27', 'awa.diallo@boitemail.fr',
             "Pointage bimensuel — les 1er et 15 du mois|Obligation de pointer avant tout déplacement professionnel"],
        ];
        $stP = $pdo->prepare("INSERT INTO personnes (nom, prenom, naissance, dossier, juge, freq_label, freq_jours, tel, email, obligations) VALUES (?,?,?,?,?,?,?,?,?,?)");
        foreach ($pers as $p) {
            $stP->execute($p);
        }

        $pts = [
            [1, 7, '09:12', 'Brig. A. MERCIER', 'Commissariat central de Bordeaux', 'SMS', 0],
            [1, 14, '10:04', 'GAV. L. FONTAINE', 'Commissariat central de Bordeaux', 'MAIL', 0],
            [2, 5, '11:31', 'Brig. A. MERCIER', 'Commissariat central de Bordeaux', 'SMS', 1],
            [2, 12, '09:47', 'Adj. S. KACI', 'Commissariat de Mérignac', 'SMS', 1],
            [3, 12, '15:22', 'GAV. L. FONTAINE', 'Brigade de gendarmerie de Libourne', 'MAIL', 2],
            [3, 15, '09:08', 'Brig. A. MERCIER', 'Commissariat central de Bordeaux', 'SMS', 2],
            [3, 19, '16:40', 'Adj. S. KACI', 'Commissariat central de Bordeaux', 'SMS', 2],
            [4, 2, '10:15', 'Brig. A. MERCIER', 'Commissariat de Mérignac', 'SMS', 0],
            [4, 9, '09:55', 'GAV. L. FONTAINE', 'Commissariat central de Bordeaux', 'MAIL', 0],
            [6, 9, '14:03', 'Adj. S. KACI', 'Brigade de gendarmerie de Libourne', 'SMS', 1],
            [6, 23, '10:26', 'Brig. A. MERCIER', 'Commissariat central de Bordeaux', 'SMS', 1],
            [1, 1, '09:05', 'Brig. A. MERCIER', 'Commissariat central de Bordeaux', 'SMS', 0],
        ];
        $stPt = $pdo->prepare("INSERT INTO pointages (ref, personne_id, agent, lieu, canal, date_iso, hash, signature, statut) VALUES (?,?,?,?,?,?,?,?,'Validé')");
        $n = 0;
        foreach ($pts as [$pid, $days, $hm, $ag, $lieu, $canal, $sig]) {
            $n++;
            $ref  = 'PJC-' . date('Y') . '-' . str_pad((string) (560 + $n), 6, '0', STR_PAD_LEFT);
            $date = date('Y-m-d', strtotime("-{$days} days")) . ' ' . $hm . ':' . str_pad((string) (($days * 7) % 60), 2, '0', STR_PAD_LEFT);
            $hash = hash('sha256', $ref . $date . $ag . $lieu . $pid);
            $stPt->execute([$ref, $pid, $ag, $lieu, $canal, $date, $hash, svg_sig($sig)]);
        }

        $sites = [
            ['Commissariat central de Bordeaux', 'Commissariat', 'TJ Bordeaux', 1],
            ['Commissariat de Mérignac', 'Commissariat', 'TJ Bordeaux', 1],
            ['Brigade de gendarmerie de Libourne', 'Brigade', 'TJ Libourne', 1],
            ["Commissariat d'Arcachon", 'Commissariat', 'TJ Bordeaux', 1],
            ['Brigade de gendarmerie de Langon', 'Brigade', 'TJ Bordeaux', 0],
        ];
        $stS = $pdo->prepare("INSERT INTO sites (nom, type, ressort, actif) VALUES (?,?,?,?)");
        foreach ($sites as $s) {
            $stS->execute($s);
        }

        $hab = [
            ['BRIG-0412', 1, 0, 1, 0],
            ['GAV-0451', 1, 0, 0, 0],
            ['ADJ-0233', 1, 0, 1, 0],
            ['GPX-0987', 0, 0, 0, 0],
        ];
        $stH = $pdo->prepare("INSERT INTO habilitations (compte, terminal, greffe, export_csv, signalement) VALUES (?,?,?,?,?)");
        foreach ($hab as $hh) {
            $stH->execute($hh);
        }

        $stSg = $pdo->prepare("INSERT INTO signalements (personne_id, motif, cree_par, etat, cree_le) VALUES (?,?,?, 'En attente', ?)");
        $stSg->execute([3, 'Absence de pointage depuis plus de 5 jours (cadence bi-hebdomadaire)', 'Greffe JLD Bordeaux', now()]);

        $genesis = str_repeat('0', 64);
        $stAu = $pdo->prepare("INSERT INTO audit (ts, action, details, acteur, profil, hash_prev, hash) VALUES (?,?,?,?,?,?,?)");
        $ts = now();
        $stAu->execute([$ts, 'GENESE', 'Initialisation de la base par install.php — schéma v1, données de démonstration', 'installateur', 'system', $genesis, hash('sha256', $genesis . '|' . $ts . '|GENESE|Initialisation de la base par install.php — schéma v1, données de démonstration')]);

        /* ---------------------- config.inc.php --------------------- */
        $cfg = "<?php\n"
            . "/* Généré par install.php le " . now() . " */\n"
            . "define('PJC_DB_HOST', " . var_export($host, true) . ");\n"
            . "define('PJC_DB_USER', " . var_export($user, true) . ");\n"
            . "define('PJC_DB_PASS', " . var_export($pass, true) . ");\n"
            . "define('PJC_DB_NAME', " . var_export($name, true) . ");\n"
            . "define('PJC_DEMO_PASS', 'pjc2026');\n";
        file_put_contents(__DIR__ . '/config.inc.php', $cfg);

        $done = true;
    } catch (Throwable $e) {
        $error = $e->getMessage();
    }
}
?>
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Installation — PJC</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;800;900&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/style.css">
</head>
<body>
<header class="topbar">
  <div class="trico"></div>
  <div class="wrap topbar-in">
    <span class="brand"><span class="brand-mark">⚖</span><span class="brand-txt">PJC<span class="brand-dot">.</span><small>Pointage judiciaire contrôlé</small></span></span>
    <span class="mono" style="color:rgba(255,255,255,.6)">installateur v1.0</span>
  </div>
</header>
<main class="wrap main" style="max-width:820px">

<?php if ($done): ?>
  <div class="flash ok fadeup"><b>Installation terminée.</b> Base créée, schéma déployé, données de démonstration injectées, <code class="mono">config.inc.php</code> généré.</div>
  <div class="card fadeup">
    <div class="card-h"><h2><em>✓</em>Prêt pour la démonstration</h2></div>
    <div class="card-b">
      <p style="margin-top:0">Connectez-vous avec le mot de passe commun <code class="mono">pjc2026</code> :</p>
      <table class="tbl">
        <thead><tr><th>Profil</th><th>Accès</th><th></th></tr></thead>
        <tbody>
          <tr><td><span class="chip danger">Agent</span></td><td>Terminal de pointage (OTP SMS/mail, signature, scellement)</td><td><a class="btn btn-sm" href="index.php">Ouvrir</a></td></tr>
          <tr><td><span class="chip ink">Greffe</span></td><td>Portail de consultation, signalements, exports</td><td><a class="btn btn-sm" href="index.php">Ouvrir</a></td></tr>
          <tr><td><span class="chip royal">Supervisé</span></td><td>Espace personnel, calendrier, attestations</td><td><a class="btn btn-sm" href="index.php">Ouvrir</a></td></tr>
          <tr><td><span class="chip warn">Admin</span></td><td>Comptes, sites, habilitations, journal d'audit</td><td><a class="btn btn-sm" href="index.php">Ouvrir</a></td></tr>
        </tbody>
      </table>
      <p class="sub" style="margin-bottom:0">⚠ En environnement réel, supprimez <code>install.php</code> après installation.</p>
    </div>
  </div>
<?php else: ?>
  <h1 style="font-family:var(--font-d);font-weight:900;font-size:34px;text-transform:uppercase;color:var(--navy);margin:8px 0 4px">Installation automatique</h1>
  <p style="color:rgba(12,23,35,.65);margin-top:0">Crée la base <code class="mono">pjc_demo</code>, le schéma (8 tables), les données de démonstration et le fichier <code class="mono">config.inc.php</code>.</p>

  <?php if ($error !== ''): ?>
    <div class="flash err fadeup"><b>Erreur :</b> <?= h($error) ?></div>
  <?php endif; ?>

  <form method="post" class="card fadeup">
    <div class="card-h"><h2><em>01</em>Connexion MySQL</h2></div>
    <div class="card-b">
      <div class="detail-grid">
        <div><label class="lbl" for="host">Hôte</label><input class="input" id="host" name="host" value="localhost" required></div>
        <div><label class="lbl" for="dbname">Nom de la base</label><input class="input" id="dbname" name="dbname" value="pjc_demo" required></div>
        <div><label class="lbl" for="user">Utilisateur</label><input class="input" id="user" name="user" value="root" required></div>
        <div><label class="lbl" for="pass">Mot de passe</label><input class="input" id="pass" name="pass" type="password" value=""></div>
      </div>
      <p class="sub">Sous Docker : hôte <code>db</code> · utilisateur <code>root</code> · mot de passe <code>root</code>.</p>
      <label style="display:flex;gap:10px;align-items:center;font-size:13px;margin:10px 0 16px;cursor:pointer">
        <input type="checkbox" name="wipe" checked> Réinstaller proprement (supprime les tables PJC existantes)
      </label>
      <button class="btn btn-red" type="submit">Installer la base de démonstration</button>
    </div>
  </form>
<?php endif; ?>
</main>
</body>
</html>
