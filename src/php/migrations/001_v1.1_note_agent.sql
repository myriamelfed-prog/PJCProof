-- ================================================================
-- PJC — migration 001 · version 1.1.0
-- Note d'agent sur les pointages + journal des envois OTP
-- Appliquée automatiquement par update.php (jamais deux fois).
-- ================================================================

ALTER TABLE pointages ADD COLUMN note VARCHAR(255) DEFAULT NULL AFTER signature;

CREATE TABLE IF NOT EXISTS otp_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    personne_id INT NOT NULL,
    canal VARCHAR(6) NOT NULL,
    destinataire VARCHAR(120) NOT NULL,
    envoye_le DATETIME NOT NULL,
    INDEX idx_pers (personne_id)
) ENGINE=InnoDB;

ALTER TABLE personnes ADD COLUMN photo VARCHAR(255) DEFAULT NULL AFTER email;
