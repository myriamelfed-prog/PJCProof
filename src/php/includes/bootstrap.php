<?php
/* ================================================================
   PJC — bootstrap : configuration, PDO, session, helpers, audit
   ================================================================ */

error_reporting(E_ALL);
ini_set('display_errors', '1');

require_once dirname(__DIR__) . '/version.php';

if (file_exists(__DIR__ . '/../config.inc.php')) {
    require __DIR__ . '/../config.inc.php';
}
session_start();

/** Version courante (marqueur tenu à jour par update.php). */
function current_version(): string
{
    return defined('PJC_VERSION') ? PJC_VERSION : '1.0.0';
}

/* ----------------------------- PDO ----------------------------- */

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        if (!defined('PJC_DB_HOST')) {
            http_response_code(500);
            exit('Configuration absente — ouvrez <a href="install.php">install.php</a> pour initialiser la base.');
        }
        $pdo = new PDO(
            'mysql:host=' . PJC_DB_HOST . ';dbname=' . PJC_DB_NAME . ';charset=utf8mb4',
            PJC_DB_USER,
            PJC_DB_PASS,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]
        );
    }
    return $pdo;
}

/* --------------------------- helpers --------------------------- */

function h(?string $s): string
{
    return htmlspecialchars($s ?? '', ENT_QUOTES, 'UTF-8');
}

function now(): string
{
    return date('Y-m-d H:i:s');
}

function fmt_date(string $dt): string
{
    return date('d/m/Y', strtotime($dt));
}

function fmt_heure(string $dt): string
{
    return date('H:i:s', strtotime($dt));
}

function fmt_datetime(string $dt): string
{
    return fmt_date($dt) . ' · ' . fmt_heure($dt);
}

function jours_depuis(string $dt): int
{
    return (int) floor((time() - strtotime($dt)) / 86400);
}

function gen_ref(): string
{
    $max = (int) db()->query("SELECT COALESCE(MAX(CAST(SUBSTRING(ref, 10) AS UNSIGNED)), 600) FROM pointages")->fetchColumn();
    return 'PJC-' . date('Y') . '-' . str_pad((string) ($max + 1), 6, '0', STR_PAD_LEFT);
}

function gen_otp(): string
{
    return (string) random_int(100000, 999999);
}

/* --------------------- audit chaîné (EX-ADM-02) ------------------ */

function audit(string $action, string $details, ?string $acteur = null, ?string $profil = null): void
{
    $pdo  = db();
    $prev = $pdo->query("SELECT hash FROM audit ORDER BY id DESC LIMIT 1")->fetchColumn();
    $prev = $prev !== false ? (string) $prev : str_repeat('0', 64);
    $ts   = date('Y-m-d H:i:s');
    $hash = hash('sha256', $prev . '|' . $ts . '|' . $action . '|' . $details);
    $st   = $pdo->prepare("INSERT INTO audit (ts, action, details, acteur, profil, hash_prev, hash)
                           VALUES (?,?,?,?,?,?,?)");
    $st->execute([
        $ts,
        $action,
        $details,
        $acteur ?? ($_SESSION['user'] ?? 'système'),
        $profil ?? ($_SESSION['profil'] ?? 'system'),
        $prev,
        $hash,
    ]);
}

/** Vérifie l'intégrité de la chaîne d'audit. Retourne [ok, total, id_cassé]. */
function verify_chain(): array
{
    $rows = db()->query("SELECT id, ts, action, details, hash_prev, hash FROM audit ORDER BY id ASC")->fetchAll();
    $prev = str_repeat('0', 64);
    foreach ($rows as $r) {
        $calc = hash('sha256', $r['hash_prev'] . '|' . $r['ts'] . '|' . $r['action'] . '|' . $r['details']);
        if ($r['hash_prev'] !== $prev || $calc !== $r['hash']) {
            return [false, count($rows), (int) $r['id']];
        }
        $prev = $r['hash'];
    }
    return [true, count($rows), 0];
}

/* --------------------------- session ---------------------------- */

function require_login(string ...$profils): void
{
    if (!isset($_SESSION['profil']) || (count($profils) && !in_array($_SESSION['profil'], $profils, true))) {
        header('Location: index.php');
        exit;
    }
}

function current_user(): string
{
    return $_SESSION['user'] ?? 'inconnu';
}

/* ---------------------------- métier ---------------------------- */

function dernier_pointage(int $personneId): ?array
{
    $st = db()->prepare("SELECT * FROM pointages WHERE personne_id = ? ORDER BY date_iso DESC LIMIT 1");
    $st->execute([$personneId]);
    $r = $st->fetch();
    return $r === false ? null : $r;
}

/** Retourne [label, tone, detail] */
function statut_mesure(array $p): array
{
    $last = dernier_pointage((int) $p['id']);
    if ($last === null) {
        return ['À convoquer', 'warn', 'Aucun pointage enregistré depuis le prononcé de la mesure.'];
    }
    $d = jours_depuis($last['date_iso']);
    if ($d > (int) $p['freq_jours'] + 2) {
        return ['Manquement', 'danger', "Dernier pointage il y a {$d} j — délai de {$p['freq_jours']} j dépassé."];
    }
    return ['En règle', 'ok', "Dernier pointage il y a {$d} j — cadence respectée."];
}

function prochain_pointage(array $p): int
{
    $last = dernier_pointage((int) $p['id']);
    $base = $last !== null ? strtotime($last['date_iso']) : time();
    $next = $base + (int) $p['freq_jours'] * 86400;
    $next = strtotime(date('Y-m-d 09:00:00', $next));
    while ($next < time()) {
        $next += (int) $p['freq_jours'] * 86400;
    }
    return $next;
}

/** Échéances d'un mois donné (timestamps). */
function echeances_mois(array $p, int $year, int $month): array
{
    $start = mktime(0, 0, 0, $month, 1, $year);
    $end   = mktime(23, 59, 59, $month + 1, 0, $year);
    $last  = dernier_pointage((int) $p['id']);
    $d     = $last !== null ? strtotime(date('Y-m-d 09:00:00', strtotime($last['date_iso']))) : strtotime(date('Y-m-d 09:00:00'));
    $freq  = max(1, (int) $p['freq_jours']) * 86400;
    while ($d > $start) {
        $d -= $freq;
    }
    $res = [];
    for ($i = 0; $i < 400; $i++) {
        if ($d > $end) {
            break;
        }
        if ($d >= $start) {
            $res[] = $d;
        }
        $d += $freq;
    }
    return $res;
}

function svg_sig(int $i): string
{
    $paths = [
        "M18 74 C 42 18, 66 96, 96 52 S 150 16, 176 56 S 226 84, 252 44 M200 70 q 30 -26 62 -6",
        "M16 60 C 50 90, 70 24, 104 50 S 148 86, 182 44 S 232 30, 258 62 M60 76 q 70 18 150 2",
        "M20 52 C 44 20, 62 92, 92 60 S 128 22, 156 58 S 210 88, 250 40 M150 74 q 52 -30 104 -8",
    ];
    $d = $paths[$i % count($paths)];
    return "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='280' height='100' viewBox='0 0 280 100'><path d='{$d}' fill='none' stroke='%23123757' stroke-width='3.4' stroke-linecap='round'/></svg>";
}
