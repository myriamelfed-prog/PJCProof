<?php
/* ================================================================
   PJC — endpoints AJAX (OTP, pointage, scellement, rappels)
   ================================================================ */
require __DIR__ . '/includes/bootstrap.php';

header('Content-Type: application/json; charset=utf-8');

function out(array $payload, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

if (!isset($_SESSION['profil'])) {
    out(['ok' => false, 'msg' => 'Session expirée — reconnectez-vous.'], 401);
}

$action = $_GET['action'] ?? '';
$input  = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    $input = $_POST;
}

try {
    switch ($action) {

        /* ---------------- EX-TER-03 : envoi OTP simulé ---------------- */
        case 'send_otp': {
            require_login('agent', 'admin');
            $pid   = (int) ($input['personne_id'] ?? 0);
            $canal = strtoupper((string) ($input['canal'] ?? 'SMS'));
            if ($pid <= 0 || !in_array($canal, ['SMS', 'MAIL'], true)) {
                out(['ok' => false, 'msg' => 'Paramètres invalides.'], 400);
            }
            $st = db()->prepare("SELECT tel, email FROM personnes WHERE id = ?");
            $st->execute([$pid]);
            $p = $st->fetch();
            if ($p === false) {
                out(['ok' => false, 'msg' => 'Personne introuvable.'], 404);
            }
            // Invalidation des codes précédents (un seul actif à la fois)
            db()->prepare("UPDATE otp_codes SET used = 1 WHERE personne_id = ? AND used = 0")->execute([$pid]);

            $code    = gen_otp();
            $expires = date('Y-m-d H:i:s', time() + 300); // 5 minutes (EX-TER-04)
            db()->prepare("INSERT INTO otp_codes (personne_id, code, canal, expires_at, created_at) VALUES (?,?,?,?," . db()->quote(now()) . ")")
                ->execute([$pid, $code, $canal, $expires]);

            $dest   = $canal === 'SMS' ? substr_replace(preg_replace('/\D/', '', $p['tel']), '••••••', 2, 6) : substr($p['email'], 0, 2) . '•••••@' . substr(strstr($p['email'], '@'), 1);
            audit('OTP_ENVOYE', "personne #{$pid} — canal {$canal} vers {$dest} (code masqué)", null, 'agent');

            // Passerelle SMS/mail SIMULÉE : le code est renvoyé à l'interface
            out(['ok' => true, 'demo_code' => $code, 'dest' => $dest, 'canal' => $canal, 'expires_at' => $expires]);
        }

        /* ---------------- EX-TER-04 : vérification OTP ---------------- */
        case 'verify_otp': {
            require_login('agent', 'admin');
            $pid  = (int) ($input['personne_id'] ?? 0);
            $code = trim((string) ($input['code'] ?? ''));
            $st   = db()->prepare("SELECT * FROM otp_codes WHERE personne_id = ? AND used = 0 ORDER BY id DESC LIMIT 1");
            $st->execute([$pid]);
            $row = $st->fetch();

            if ($row === false) {
                out(['ok' => false, 'msg' => 'Aucun code actif — renvoyez un code.']);
            }
            if (strtotime($row['expires_at']) < time()) {
                db()->prepare("UPDATE otp_codes SET used = 1 WHERE id = ?")->execute([$row['id']]);
                out(['ok' => false, 'expired' => true, 'msg' => 'Code expiré (validité 5 min) — renvoyez un code.']);
            }
            if ($row['code'] !== $code) {
                $t = (int) $row['tentatives'] + 1;
                if ($t >= 3) {
                    db()->prepare("UPDATE otp_codes SET used = 1, tentatives = 3 WHERE id = ?")->execute([$row['id']]);
                    audit('OTP_REFUSE', "personne #{$pid} — code désactivé après 3 échecs", null, 'agent');
                    out(['ok' => false, 'burned' => true, 'msg' => 'Code désactivé après 3 échecs — renvoyez un code.']);
                }
                db()->prepare("UPDATE otp_codes SET tentatives = ? WHERE id = ?")->execute([$t, $row['id']]);
                out(['ok' => false, 'msg' => 'Code erroné — essai ' . $t . '/3.']);
            }

            db()->prepare("UPDATE otp_codes SET used = 1 WHERE id = ?")->execute([$row['id']]);
            $_SESSION['otp_ok'][$pid] = time();
            audit('OTP_VERIFIE', "personne #{$pid} — canal {$row['canal']}, code confirmé", null, 'agent');
            out(['ok' => true]);
        }

        /* ------------ EX-TER-05/06/07 : enregistrement pointage --------- */
        case 'save_pointage': {
            require_login('agent', 'admin');
            $pid       = (int) ($input['personne_id'] ?? 0);
            $canal     = strtoupper((string) ($input['canal'] ?? 'SMS'));
            $signature = (string) ($input['signature'] ?? '');
            $lieu      = trim((string) ($input['lieu'] ?? ''));
            $agent     = trim((string) ($input['agent'] ?? ''));
            $horsLigne = !empty($input['hors_ligne']);

            if ($pid <= 0 || $signature === '' || $lieu === '' || $agent === '') {
                out(['ok' => false, 'msg' => 'Données incomplètes.'], 400);
            }
            // Garde-fou serveur : OTP vérifié, sauf capture dégradée (EX-TER-07)
            if (!$horsLigne && empty($_SESSION['otp_ok'][$pid])) {
                out(['ok' => false, 'msg' => 'Vérification OTP requise avant scellement.'], 403);
            }
            unset($_SESSION['otp_ok'][$pid]);

            $ref    = gen_ref();
            $date   = now();
            $statut = $horsLigne ? 'À sceller' : 'Validé';
            $hash   = hash('sha256', $ref . '|' . $date . '|' . $pid . '|' . $agent . '|' . $lieu . '|' . $canal);

            db()->prepare("INSERT INTO pointages (ref, personne_id, agent, lieu, canal, date_iso, hash, signature, statut, hors_ligne)
                           VALUES (?,?,?,?,?,?,?,?,?,?)")
                ->execute([$ref, $pid, $agent, $lieu, $canal, $date, $hash, $signature, $statut, $horsLigne ? 1 : 0]);

            audit(
                $horsLigne ? 'POINTAGE_CAPTURE_DEGRADEE' : 'POINTAGE_VALIDÉ',
                "{$ref} — personne #{$pid}, {$lieu}, canal {$canal}, empreinte " . substr($hash, 0, 12) . "…",
                null,
                'agent'
            );
            out(['ok' => true, 'rec' => ['ref' => $ref, 'date_iso' => $date, 'hash' => $hash, 'statut' => $statut, 'lieu' => $lieu, 'agent' => $agent, 'canal' => $canal]]);
        }

        /* --------------- EX-TER-07 : resynchronisation ------------------ */
        case 'pending': {
            require_login('agent', 'admin');
            $rows = db()->query("SELECT id, ref, personne_id, date_iso FROM pointages WHERE statut = 'À sceller' ORDER BY id")->fetchAll();
            out(['ok' => true, 'items' => $rows]);
        }
        case 'resync': {
            require_login('agent', 'admin');
            $id = (int) ($input['id'] ?? 0);
            $st = db()->prepare("SELECT ref FROM pointages WHERE id = ? AND statut = 'À sceller'");
            $st->execute([$id]);
            $row = $st->fetch();
            if ($row === false) {
                out(['ok' => false, 'msg' => 'Pointage introuvable ou déjà scellé.'], 404);
            }
            db()->prepare("UPDATE pointages SET statut = 'Validé', hors_ligne = 0 WHERE id = ?")->execute([$id]);
            audit('SCELLEMENT_RESYNCHRONISATION', "{$row['ref']} — capture dégradée scellée après retour du réseau", null, 'agent');
            out(['ok' => true, 'ref' => $row['ref']]);
        }

        /* ------------------- EX-PPS-02 : rappel J-1 --------------------- */
        case 'rappel': {
            require_login('supervise');
            $pid    = (int) ($_SESSION['personne_id'] ?? 0);
            $canal  = strtoupper((string) ($input['canal'] ?? 'SMS'));
            $apercu = (string) ($input['apercu'] ?? '');
            audit('RAPPEL_J1', "personne #{$pid} — rappel programmé par {$canal}" . ($apercu !== '' ? ' — test : « ' . mb_substr($apercu, 0, 80) . ' »' : ''), null, 'supervise');
            out(['ok' => true, 'msg' => 'Rappel J-1 programmé par ' . $canal . '.']);
        }

        default:
            out(['ok' => false, 'msg' => 'Action inconnue.'], 400);
    }
} catch (Throwable $e) {
    out(['ok' => false, 'msg' => 'Erreur serveur : ' . $e->getMessage()], 500);
}
