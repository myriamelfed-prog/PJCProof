-- ================================================================
-- PJC — migration 002 · version 1.2.0 (patch correctif upload)
-- Espace documentaire + enrôlement première visite (EX-TER-08/09)
-- Appliquée automatiquement par update.php (jamais deux fois).
-- ================================================================

CREATE TABLE IF NOT EXISTS documents (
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
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS enrolements (
    personne_id INT NOT NULL PRIMARY KEY,
    tel_ok TINYINT(1) NOT NULL DEFAULT 0,
    mail_ok TINYINT(1) NOT NULL DEFAULT 0,
    sig_type VARCHAR(12) DEFAULT NULL,
    sig_data LONGTEXT NULL,
    cree_le DATETIME NOT NULL
) ENGINE=InnoDB;
