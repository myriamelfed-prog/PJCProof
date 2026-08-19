import installSrc from "./php/install.php?raw";
import indexSrc from "./php/index.php?raw";
import apiSrc from "./php/api.php?raw";
import pointageSrc from "./php/pointage.php?raw";
import greffeSrc from "./php/greffe.php?raw";
import espaceSrc from "./php/espace.php?raw";
import adminSrc from "./php/admin.php?raw";
import bootstrapSrc from "./php/includes/bootstrap.php?raw";
import layoutSrc from "./php/includes/layout.php?raw";
import styleSrc from "./php/assets/style.css?raw";
import updateSrc from "./php/update.php?raw";
import rollbackSrc from "./php/rollback.php?raw";
import uploadSrc from "./php/upload.php?raw";
import versionSrc from "./php/version.php?raw";
import migrationSrc from "./php/migrations/001_v1.1_note_agent.sql?raw";
import migration2Src from "./php/migrations/002_v1.2_documents.sql?raw";
import manifestSrc from "./php/update.manifest.exemple.json?raw";
import dockerfileSrc from "./php/Dockerfile?raw";
import composeSrc from "./php/docker-compose.yml?raw";
import readmeSrc from "./php/lisez-moi.txt?raw";

export interface PhpFile {
  path: string;
  group: string;
  desc: string;
  content: string;
}

export const PHP_FILES: PhpFile[] = [
  { path: "install.php", group: "Racine", desc: "Installateur automatique — schéma SQL, seeds, génération de config.inc.php", content: installSrc },
  { path: "index.php", group: "Racine", desc: "Connexion multi-profils (agent, greffe, supervisé, admin)", content: indexSrc },
  { path: "pointage.php", group: "Racine", desc: "Terminal police/gendarmerie — EX-TER-01 à 07, mode dégradé inclus", content: pointageSrc },
  { path: "api.php", group: "Racine", desc: "Endpoints AJAX — OTP, scellement, resynchronisation, rappels", content: apiSrc },
  { path: "greffe.php", group: "Racine", desc: "Portail greffe — EX-GRE-01 à 05, signalements JLD, exports", content: greffeSrc },
  { path: "espace.php", group: "Racine", desc: "Espace supervisé — EX-PPS-01 à 03, calendrier, attestations", content: espaceSrc },
  { path: "admin.php", group: "Racine", desc: "Back-office — comptes, sites, habilitations, audit vérifiable", content: adminSrc },
  { path: "upload.php", group: "Racine", desc: "Espace documentaire — téléversement des pièces du contrôle judiciaire (EX-TER-08), ajouté par le patch v1.2.0", content: uploadSrc },
  { path: "includes/bootstrap.php", group: "includes/", desc: "PDO, sessions, helpers métier, audit chaîné SHA-256", content: bootstrapSrc },
  { path: "includes/layout.php", group: "includes/", desc: "Gabarit HTML commun (en-tête tricolore, navigation, horloge)", content: layoutSrc },
  { path: "assets/style.css", group: "assets/", desc: "Feuille de style complète + règles d'impression des récépissés", content: styleSrc },
  { path: "update.php", group: "Mise à jour", desc: "Installeur de paquet : vérification des empreintes, sauvegarde, migrations SQL, application, audit", content: updateSrc },
  { path: "rollback.php", group: "Mise à jour", desc: "Restauration des fichiers depuis une sauvegarde (backups/)", content: rollbackSrc },
  { path: "version.php", group: "Mise à jour", desc: "Marqueur de version — remplacé automatiquement par chaque paquet", content: versionSrc },
  { path: "migrations/001_v1.1_note_agent.sql", group: "Mise à jour", desc: "Migration SQL v1.1.0 — note d'agent et journal des envois OTP", content: migrationSrc },
  { path: "migrations/002_v1.2_documents.sql", group: "Mise à jour", desc: "Migration SQL v1.2.0 — tables documents et enrolements (patch correctif upload)", content: migration2Src },
  { path: "update.manifest.exemple.json", group: "Mise à jour", desc: "Format de manifeste d'un paquet auto-installable (version, migrations, empreintes)", content: manifestSrc },
  { path: "Dockerfile", group: "Déploiement", desc: "Image PHP 8.2 Apache avec pdo_mysql", content: dockerfileSrc },
  { path: "docker-compose.yml", group: "Déploiement", desc: "Orchestration web + MySQL 8", content: composeSrc },
  { path: "lisez-moi.txt", group: "Déploiement", desc: "Instructions XAMPP / Docker, comptes de démonstration", content: readmeSrc },
];
