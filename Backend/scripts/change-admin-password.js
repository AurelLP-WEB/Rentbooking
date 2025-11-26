#!/usr/bin/env node
// 🔒 ADMIN PASSWORD CHANGER
// Säkert script för att byta admin-lösenord från default

const admin = require('firebase-admin');
const bcrypt = require('bcrypt');
const readline = require('readline');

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
  critical: (msg) => console.log(`${colors.red}${colors.bright}🚨 ${msg}${colors.reset}`),
  header: (msg) => console.log(`${colors.cyan}${colors.bright}\n🔒 ${msg}${colors.reset}`)
};

// Readline interface för säker lösenordsinmatning
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

class AdminPasswordChanger {
  constructor() {
    this.db = null;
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
          log.critical('Firebase service account key saknas!');
          log.info('Sätt FIREBASE_SERVICE_ACCOUNT_KEY miljövariabel eller lägg serviceAccountKey.json i projektroten');
          process.exit(1);
        }
      }

      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        databaseURL: `https://${serviceAccount.project_id}-default-rtdb.firebaseio.com/`
      });

      this.db = admin.firestore();
      this.isInitialized = true;
      log.success('Firebase Admin initialiserat');
      
    } catch (error) {
      log.critical(`Firebase initialization misslyckades: ${error.message}`);
      process.exit(1);
    }
  }

  // Validera lösenordsstyrka
  validatePasswordStrength(password) {
    const requirements = {
      minLength: password.length >= 12,
      hasUppercase: /[A-Z]/.test(password),
      hasLowercase: /[a-z]/.test(password),
      hasNumbers: /\d/.test(password),
      hasSymbols: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
      noCommonWords: !/(admin|password|123456|qwerty|letmein)/i.test(password)
    };

    const failed = Object.entries(requirements)
      .filter(([_, passed]) => !passed)
      .map(([req]) => req);

    return {
      isStrong: failed.length === 0,
      failed,
      score: Object.values(requirements).filter(Boolean).length
    };
  }

  // Säker lösenordsinmatning
  securePasswordInput(prompt) {
    return new Promise((resolve) => {
      process.stdout.write(prompt);
      process.stdin.setRawMode(true);
      process.stdin.resume();
      process.stdin.setEncoding('utf8');

      let password = '';
      
      process.stdin.on('data', (char) => {
        char = char.toString();
        
        switch (char) {
          case '\n':
          case '\r':
          case '\u0004': // Ctrl+D
            process.stdin.setRawMode(false);
            process.stdin.pause();
            process.stdout.write('\n');
            resolve(password);
            break;
          case '\u0003': // Ctrl+C
            process.stdout.write('\n');
            process.exit(1);
            break;
          case '\u007f': // Backspace
          case '\b':
            if (password.length > 0) {
              password = password.slice(0, -1);
              process.stdout.write('\b \b');
            }
            break;
          default:
            password += char;
            process.stdout.write('*');
        }
      });
    });
  }

  // Hitta admin-användare
  async findAdminUser() {
    try {
      const adminQuery = await this.db.collection('users')
        .where('roll', '==', 'admin')
        .where('email', '==', 'admin@bokarent.se')
        .limit(1)
        .get();

      if (adminQuery.empty) {
        log.warning('Admin-användare inte hittad i Firestore');
        return null;
      }

      const adminDoc = adminQuery.docs[0];
      return {
        id: adminDoc.id,
        data: adminDoc.data()
      };

    } catch (error) {
      log.error(`Fel vid sökning av admin-användare: ${error.message}`);
      return null;
    }
  }

  // Kontrollera nuvarande lösenord
  async checkCurrentPassword() {
    try {
      // Försök logga in med default lösenord för att verifiera att det fortfarande används
      const auth = admin.auth();
      
      // Kontrollera om admin@bokarent.se användare finns i Firebase Auth
      try {
        const userRecord = await auth.getUserByEmail('admin@bokarent.se');
        log.info(`Admin-användare hittad i Firebase Auth: ${userRecord.uid}`);
        return userRecord;
      } catch (error) {
        if (error.code === 'auth/user-not-found') {
          log.warning('Admin-användare inte hittad i Firebase Auth');
          return null;
        }
        throw error;
      }

    } catch (error) {
      log.error(`Fel vid kontroll av nuvarande lösenord: ${error.message}`);
      return null;
    }
  }

  // Byt lösenord
  async changePassword() {
    log.header('ADMIN LÖSENORDSBYTE');
    
    // Kontrollera nuvarande admin-användare
    const authUser = await this.checkCurrentPassword();
    const firestoreUser = await this.findAdminUser();
    
    if (!authUser) {
      log.critical('Admin-användare inte hittad i Firebase Auth!');
      log.info('Kör "npm run seed" för att skapa admin-användaren först');
      process.exit(1);
    }

    log.info(`Byter lösenord för: ${authUser.email}`);
    log.warning('VIKTIGT: Skriv ner det nya lösenordet på en säker plats!\n');

    let newPassword;
    let confirmPassword;
    let attempts = 0;
    const maxAttempts = 3;

    while (attempts < maxAttempts) {
      // Ange nytt lösenord
      newPassword = await this.securePasswordInput('Ange nytt starkt lösenord: ');
      
      if (newPassword.length === 0) {
        log.error('Lösenord kan inte vara tomt');
        attempts++;
        continue;
      }

      // Validera lösenordsstyrka
      const validation = this.validatePasswordStrength(newPassword);
      
      if (!validation.isStrong) {
        log.error('Lösenordet är för svagt! Krav som saknas:');
        validation.failed.forEach(req => {
          const requirements = {
            minLength: '- Minst 12 tecken',
            hasUppercase: '- Minst en stor bokstav',
            hasLowercase: '- Minst en liten bokstav', 
            hasNumbers: '- Minst en siffra',
            hasSymbols: '- Minst en symbol (!@#$%^&* etc.)',
            noCommonWords: '- Inga vanliga lösenord (admin, password, etc.)'
          };
          log.error(`  ${requirements[req]}`);
        });
        attempts++;
        continue;
      }

      // Bekräfta lösenord
      confirmPassword = await this.securePasswordInput('Bekräfta nytt lösenord: ');
      
      if (newPassword !== confirmPassword) {
        log.error('Lösenorden matchar inte! Försök igen.');
        attempts++;
        continue;
      }

      break;
    }

    if (attempts >= maxAttempts) {
      log.critical('För många misslyckade försök. Avbryter.');
      process.exit(1);
    }

    // Bekräftelse
    const confirm = await new Promise((resolve) => {
      rl.question('\nÄr du säker på att du vill byta admin-lösenord? (ja/nej): ', resolve);
    });

    if (confirm.toLowerCase() !== 'ja') {
      log.info('Lösenordsbyte avbrutet av användare');
      process.exit(0);
    }

    try {
      // Uppdatera lösenord i Firebase Auth
      await admin.auth().updateUser(authUser.uid, {
        password: newPassword
      });

      log.success('Lösenord uppdaterat i Firebase Auth');

      // Uppdatera timestamp i Firestore om användaren finns
      if (firestoreUser) {
        await this.db.collection('users').doc(firestoreUser.id).update({
          passwordChangedAt: admin.firestore.FieldValue.serverTimestamp(),
          lastUpdated: admin.firestore.FieldValue.serverTimestamp()
        });
        log.success('Timestamp uppdaterad i Firestore');
      }

      // Säkerhetslogg
      await this.logSecurityEvent('admin_password_changed', {
        userId: authUser.uid,
        email: authUser.email,
        timestamp: new Date().toISOString(),
        source: 'admin_password_script'
      });

      log.success('\n🎉 Admin-lösenord har bytts framgångsrikt!');
      log.warning('⚠️  VIKTIGT: Ta bort default lösenordet från alla script och dokumentation');
      log.info('✅ Nästa steg: Logga in med det nya lösenordet för att verifiera');

    } catch (error) {
      log.critical(`Lösenordsbyte misslyckades: ${error.message}`);
      process.exit(1);
    }
  }

  // Logga säkerhetshändelse
  async logSecurityEvent(eventType, details) {
    try {
      await this.db.collection('admin').doc('security_logs').collection('events').add({
        eventType,
        details,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        severity: 'high'
      });
    } catch (error) {
      log.warning(`Kunde inte logga säkerhetshändelse: ${error.message}`);
    }
  }

  // Huvudfunktion
  async run() {
    console.log(`${colors.cyan}${colors.bright}
╔══════════════════════════════════════╗
║        🔒 ADMIN PASSWORD CHANGER      ║
║                                      ║
║  Detta script byter admin-lösenord   ║
║  från default till ett starkt lösen  ║
╚══════════════════════════════════════╝${colors.reset}\n`);

    await this.initialize();
    await this.changePassword();
    
    rl.close();
    process.exit(0);
  }
}

// Kör script om det körs direkt
if (require.main === module) {
  const changer = new AdminPasswordChanger();
  changer.run().catch((error) => {
    log.critical(`Oväntat fel: ${error.message}`);
    process.exit(1);
  });
}

module.exports = AdminPasswordChanger; 