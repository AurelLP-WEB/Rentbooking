#!/usr/bin/env node
// 💾 FIRESTORE BACKUP SYSTEM
// Automatiska säkerhetskopior och disaster recovery

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// ANSI färgkoder
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

const log = {
  success: (msg) => console.log(`${colors.green}✅ ${msg}${colors.reset}`),
  error: (msg) => console.log(`${colors.red}❌ ${msg}${colors.reset}`),
  warning: (msg) => console.log(`${colors.yellow}⚠️  ${msg}${colors.reset}`),
  info: (msg) => console.log(`${colors.blue}ℹ️  ${msg}${colors.reset}`),
  header: (msg) => console.log(`${colors.cyan}${colors.bright}\n💾 ${msg}${colors.reset}`)
};

// Backup konfiguration
const BACKUP_CONFIG = {
  COLLECTIONS: [
    'users',
    'companies', 
    'foretagsProfil',
    'foretagTjanster',
    'bookings',
    'kategorier',
    'recensioner',
    'ledigaTider',
    'notifications',
    'audit_logs'
  ],
  
  BACKUP_LOCATION: './backups',
  RETENTION_DAYS: 30,
  MAX_BACKUPS: 50,
  
  SCHEDULES: {
    DAILY: '0 2 * * *',      // 02:00 varje dag
    WEEKLY: '0 3 * * 0',     // 03:00 varje söndag
    MONTHLY: '0 4 1 * *'     // 04:00 första dagen varje månad
  }
};

class FirestoreBackupManager {
  constructor() {
    this.db = null;
    this.projectId = null;
    this.isInitialized = false;
  }

  // Initiera Firebase Admin
  async initialize() {
    try {
      let serviceAccount;
      
      if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
        serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      } else {
        try {
          serviceAccount = require('../serviceAccountKey.json');
        } catch (error) {
          log.error('Firebase service account key saknas!');
          log.info('Sätt FIREBASE_SERVICE_ACCOUNT_KEY miljövariabel eller lägg serviceAccountKey.json i projektroten');
          process.exit(1);
        }
      }

      this.projectId = serviceAccount.project_id;

      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        databaseURL: `https://${this.projectId}-default-rtdb.firebaseio.com/`
      });

      this.db = admin.firestore();
      this.isInitialized = true;
      log.success('Firebase Admin initialiserat');
      
    } catch (error) {
      log.error(`Firebase initialization misslyckades: ${error.message}`);
      process.exit(1);
    }
  }

  // Skapa backup-mapp
  ensureBackupDirectory() {
    const backupDir = path.resolve(BACKUP_CONFIG.BACKUP_LOCATION);
    
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
      log.success(`Backup-mapp skapad: ${backupDir}`);
    }
    
    return backupDir;
  }

  // Säkerhetskopiera enskild collection
  async backupCollection(collectionName, outputDir) {
    try {
      log.info(`Säkerhetskopierar collection: ${collectionName}`);
      
      const collectionRef = this.db.collection(collectionName);
      const snapshot = await collectionRef.get();
      
      const data = [];
      snapshot.forEach(doc => {
        data.push({
          id: doc.id,
          data: doc.data(),
          metadata: {
            createTime: doc.createTime,
            updateTime: doc.updateTime
          }
        });
      });

      const fileName = `${collectionName}_${new Date().toISOString().split('T')[0]}.json`;
      const filePath = path.join(outputDir, fileName);
      
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
      
      log.success(`${collectionName}: ${data.length} dokument → ${fileName}`);
      return { collection: collectionName, documents: data.length, file: fileName };
      
    } catch (error) {
      log.error(`Fel vid backup av ${collectionName}: ${error.message}`);
      return { collection: collectionName, error: error.message };
    }
  }

  // Fullständig databas-backup
  async performFullBackup() {
    log.header('FULLSTÄNDIG DATABAS-BACKUP');
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupDir = this.ensureBackupDirectory();
    const sessionDir = path.join(backupDir, `backup_${timestamp}`);
    
    fs.mkdirSync(sessionDir, { recursive: true });
    
    const results = {
      timestamp,
      success: [],
      errors: [],
      totalDocuments: 0
    };

    // Säkerhetskopiera alla collections
    for (const collection of BACKUP_CONFIG.COLLECTIONS) {
      const result = await this.backupCollection(collection, sessionDir);
      
      if (result.error) {
        results.errors.push(result);
      } else {
        results.success.push(result);
        results.totalDocuments += result.documents;
      }
    }

    // Metadata för backup
    const metadata = {
      timestamp,
      projectId: this.projectId,
      collections: BACKUP_CONFIG.COLLECTIONS,
      results,
      backupVersion: '1.0',
      environment: process.env.NODE_ENV || 'development'
    };

    fs.writeFileSync(
      path.join(sessionDir, 'backup_metadata.json'),
      JSON.stringify(metadata, null, 2)
    );

    // Komprimera backup
    await this.compressBackup(sessionDir);
    
    log.success(`\n🎉 Backup slutförd!`);
    log.info(`📊 ${results.success.length} collections säkerhetskopierade`);
    log.info(`📄 ${results.totalDocuments} dokument totalt`);
    
    if (results.errors.length > 0) {
      log.warning(`⚠️ ${results.errors.length} fel uppstod`);
    }

    return results;
  }

  // Komprimera backup
  async compressBackup(backupDir) {
    try {
      const backupName = path.basename(backupDir);
      const parentDir = path.dirname(backupDir);
      const zipFile = path.join(parentDir, `${backupName}.zip`);

      // Använd 7-zip om tillgängligt, annars powershell
      try {
        execSync(`7z a "${zipFile}" "${backupDir}\\*"`, { stdio: 'pipe' });
      } catch {
        // Fallback till PowerShell Compress-Archive
        execSync(`powershell "Compress-Archive -Path '${backupDir}\\*' -DestinationPath '${zipFile}'"`, { stdio: 'pipe' });
      }

      // Ta bort okomprimerad mapp
      fs.rmSync(backupDir, { recursive: true, force: true });
      
      log.success(`Backup komprimerad: ${path.basename(zipFile)}`);
      
    } catch (error) {
      log.warning(`Komprimering misslyckades: ${error.message}`);
    }
  }

  // Rensa gamla backups
  async cleanupOldBackups() {
    log.header('RENSNING AV GAMLA BACKUPS');
    
    const backupDir = path.resolve(BACKUP_CONFIG.BACKUP_LOCATION);
    if (!fs.existsSync(backupDir)) return;

    const files = fs.readdirSync(backupDir)
      .filter(file => file.startsWith('backup_') && file.endsWith('.zip'))
      .map(file => ({
        name: file,
        path: path.join(backupDir, file),
        stats: fs.statSync(path.join(backupDir, file))
      }))
      .sort((a, b) => b.stats.mtime - a.stats.mtime);

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - BACKUP_CONFIG.RETENTION_DAYS);

    let deletedCount = 0;

    // Ta bort gamla filer (baserat på datum)
    files.forEach(file => {
      if (file.stats.mtime < cutoffDate) {
        fs.unlinkSync(file.path);
        deletedCount++;
        log.info(`Borttagen gammal backup: ${file.name}`);
      }
    });

    // Ta bort överskjutande filer (behåll endast MAX_BACKUPS)
    if (files.length - deletedCount > BACKUP_CONFIG.MAX_BACKUPS) {
      const filesToDelete = files.slice(BACKUP_CONFIG.MAX_BACKUPS);
      filesToDelete.forEach(file => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
          deletedCount++;
          log.info(`Borttagen överskjutande backup: ${file.name}`);
        }
      });
    }

    if (deletedCount === 0) {
      log.success('Inga gamla backups att rensa');
    } else {
      log.success(`${deletedCount} gamla backups rensade`);
    }
  }

  // Återställning från backup
  async restoreFromBackup(backupPath, options = {}) {
    log.header('ÅTERSTÄLLNING FRÅN BACKUP');
    
    const { dryRun = false, collections = null } = options;
    
    if (dryRun) {
      log.info('DRY RUN - Inga ändringar kommer att göras');
    }

    // Ladda backup metadata
    const metadataPath = path.join(backupPath, 'backup_metadata.json');
    if (!fs.existsSync(metadataPath)) {
      throw new Error('Backup metadata saknas');
    }

    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    log.info(`Återställer backup från: ${metadata.timestamp}`);

    const collectionsToRestore = collections || metadata.collections;
    
    for (const collectionName of collectionsToRestore) {
      await this.restoreCollection(collectionName, backupPath, dryRun);
    }

    log.success('Återställning slutförd!');
  }

  // Återställ enskild collection
  async restoreCollection(collectionName, backupPath, dryRun = false) {
    try {
      const files = fs.readdirSync(backupPath)
        .filter(file => file.startsWith(collectionName) && file.endsWith('.json'));

      if (files.length === 0) {
        log.warning(`Ingen backup hittad för collection: ${collectionName}`);
        return;
      }

      const backupFile = files[0]; // Ta senaste
      const filePath = path.join(backupPath, backupFile);
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

      log.info(`Återställer ${collectionName}: ${data.length} dokument`);

      if (!dryRun) {
        const batch = this.db.batch();
        
        data.forEach(item => {
          const docRef = this.db.collection(collectionName).doc(item.id);
          batch.set(docRef, item.data);
        });

        await batch.commit();
      }

      log.success(`${collectionName}: ${data.length} dokument återställda`);
      
    } catch (error) {
      log.error(`Fel vid återställning av ${collectionName}: ${error.message}`);
    }
  }

  // Skapa backup-scheman
  createBackupScheduler() {
    log.header('SKAPAR BACKUP-SCHEMAN');

    const cronScript = `#!/usr/bin/env node
// Automatiska backup-scheman för BokaRent

const { spawn } = require('child_process');
const path = require('path');

const runBackup = (type) => {
  console.log(\`\${new Date().toISOString()}: Kör \${type} backup\`);
  
  const backup = spawn('node', [path.join(__dirname, 'setup-backups.js'), '--auto'], {
    stdio: 'inherit'
  });
  
  backup.on('close', (code) => {
    console.log(\`\${new Date().toISOString()}: \${type} backup slutförd med kod \${code}\`);
  });
};

// Scheman (använd cron eller Windows Task Scheduler)
const schedules = {
  daily: () => runBackup('daily'),
  weekly: () => runBackup('weekly'),
  monthly: () => runBackup('monthly')
};

// Exportera för användning med schemaläggningstjänster
module.exports = schedules;

// Om körs direkt, kör daglig backup
if (require.main === module) {
  schedules.daily();
}`;

    fs.writeFileSync('scripts/backup-scheduler.js', cronScript);
    log.success('Backup scheduler skapad: scripts/backup-scheduler.js');

    // Windows Task Scheduler setup
    const windowsTaskScript = `@echo off
REM Windows Task Scheduler setup för BokaRent backups

echo Skapar schemalagda backup-tasks...

REM Daglig backup 02:00
schtasks /create /tn "BokaRent Daily Backup" /tr "node \\"${process.cwd()}\\\\scripts\\\\backup-scheduler.js\\"" /sc daily /st 02:00 /f

REM Veckovis backup söndag 03:00  
schtasks /create /tn "BokaRent Weekly Backup" /tr "node \\"${process.cwd()}\\\\scripts\\\\setup-backups.js\\" --weekly" /sc weekly /d SUN /st 03:00 /f

REM Månadsvis backup första dagen 04:00
schtasks /create /tn "BokaRent Monthly Backup" /tr "node \\"${process.cwd()}\\\\scripts\\\\setup-backups.js\\" --monthly" /sc monthly /d 1 /st 04:00 /f

echo Backup-scheman skapade!
echo Kör "schtasks /query /tn "BokaRent*"" för att se skapade tasks
pause`;

    fs.writeFileSync('scripts/setup-windows-backup-schedule.bat', windowsTaskScript);
    log.success('Windows scheduler setup: scripts/setup-windows-backup-schedule.bat');
  }

  // Huvudfunktion
  async run() {
    const args = process.argv.slice(2);
    const command = args[0] || 'backup';

    console.log(`${colors.cyan}${colors.bright}
╔════════════════════════════════════════════════╗
║            💾 FIRESTORE BACKUP SYSTEM          ║
║                                                ║
║  Automatiska säkerhetskopior och recovery     ║
╚════════════════════════════════════════════════╝${colors.reset}\n`);

    await this.initialize();

    switch (command) {
      case 'backup':
      case '--auto':
        await this.performFullBackup();
        await this.cleanupOldBackups();
        break;
        
      case 'cleanup':
        await this.cleanupOldBackups();
        break;
        
      case 'restore':
        const backupPath = args[1];
        if (!backupPath) {
          log.error('Backup-sökväg krävs för återställning');
          process.exit(1);
        }
        await this.restoreFromBackup(backupPath);
        break;
        
      case 'schedule':
        this.createBackupScheduler();
        break;
        
      default:
        log.info('Tillgängliga kommandon:');
        log.info('  backup   - Kör fullständig backup');
        log.info('  cleanup  - Rensa gamla backups');
        log.info('  restore <path> - Återställ från backup');
        log.info('  schedule - Skapa automatiska scheman');
    }
  }
}

// Kör backup om script körs direkt
if (require.main === module) {
  const backupManager = new FirestoreBackupManager();
  backupManager.run().catch(console.error);
}

module.exports = FirestoreBackupManager; 