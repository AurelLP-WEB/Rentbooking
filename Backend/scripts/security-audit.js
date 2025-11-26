#!/usr/bin/env node
// 🔒 SECURITY AUDIT SCRIPT
// Omfattande säkerhetsanalys för BokaRent applikation

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const crypto = require('crypto');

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
  critical: (msg) => console.log(`${colors.red}${colors.bright}🚨 KRITISKT: ${msg}${colors.reset}`),
  header: (msg) => console.log(`${colors.cyan}${colors.bright}\n🔒 ${msg}${colors.reset}`)
};

// Säkerhetsregler och patterns
const SECURITY_PATTERNS = {
  // Känsliga data i kod
  SECRETS: [
    /api[_-]?key\s*[:=]\s*['"][^'"]+['"]/gi,
    /secret[_-]?key\s*[:=]\s*['"][^'"]+['"]/gi,
    /password\s*[:=]\s*['"][^'"]+['"]/gi,
    /token\s*[:=]\s*['"][^'"]+['"]/gi,
    /sk_live_[a-zA-Z0-9]+/gi,
    /pk_live_[a-zA-Z0-9]+/gi
  ],

  // Osäkra patterns
  UNSAFE_PATTERNS: [
    /eval\s*\(/gi,
    /document\.write\s*\(/gi,
    /innerHTML\s*[=]/gi,
    /dangerouslySetInnerHTML/gi,
    /window\.open\s*\(/gi,
    /localStorage\.setItem.*password/gi,
    /sessionStorage\.setItem.*password/gi
  ],

  // SQL injection risks
  SQL_INJECTION: [
    /query\s*\(\s*['"].*\+.*['"]/gi,
    /WHERE.*\+.*['"].*\+/gi,
    /SELECT.*\+.*FROM/gi
  ],

  // XSS risks
  XSS_PATTERNS: [
    /\$\{.*\}/gi, // Template literal injections
    /React\.createElement\(.*user/gi,
    /href\s*=\s*\{.*user/gi
  ]
};

const SECURITY_FILES = {
  CRITICAL: [
    'server.js',
    'src/firebase.js',
    'src/constants.js',
    '.env',
    '.env.example'
  ],
  
  CONFIG_FILES: [
    'package.json',
    'firebase.json',
    'firestore.rules',
    'storage.rules'
  ]
};

class SecurityAuditor {
  constructor() {
    this.findings = {
      critical: [],
      high: [],
      medium: [],
      low: [],
      info: []
    };
    this.statistics = {
      filesScanned: 0,
      secretsFound: 0,
      vulnerabilities: 0,
      configIssues: 0
    };
  }

  // Skanna efter secrets och känslig data
  scanForSecrets() {
    log.header('SECRETS & KÄNSLIG DATA');

    const filesToScan = this.getAllSourceFiles();
    
    filesToScan.forEach(filePath => {
      this.statistics.filesScanned++;
      const content = fs.readFileSync(filePath, 'utf8');
      
      // Skanna efter secrets
      SECURITY_PATTERNS.SECRETS.forEach(pattern => {
        const matches = content.match(pattern);
        if (matches) {
          matches.forEach(match => {
            this.statistics.secretsFound++;
            this.findings.critical.push({
              type: 'SECRET_IN_CODE',
              file: filePath,
              issue: 'Möjlig secret/API-nyckel i kod',
              evidence: match.substring(0, 50) + '...',
              severity: 'CRITICAL',
              recommendation: 'Flytta till miljövariabler och regenerera nyckeln'
            });
          });
        }
      });

      // Skanna default lösenord
      if (content.includes('admin123456')) {
        this.findings.critical.push({
          type: 'DEFAULT_PASSWORD',
          file: filePath,
          issue: 'Default admin-lösenord hittad',
          evidence: 'admin123456',
          severity: 'CRITICAL',
          recommendation: 'Byt admin-lösenord omedelbart'
        });
      }
    });

    if (this.statistics.secretsFound === 0) {
      log.success('Inga hårdkodade secrets hittade');
    } else {
      log.critical(`${this.statistics.secretsFound} möjliga secrets hittade!`);
    }
  }

  // Skanna efter osäkra kodpraktiker
  scanForUnsafePractices() {
    log.header('OSÄKRA KODPRAKTIKER');

    const filesToScan = this.getAllSourceFiles();
    
    filesToScan.forEach(filePath => {
      const content = fs.readFileSync(filePath, 'utf8');
      
      // Osäkra patterns
      SECURITY_PATTERNS.UNSAFE_PATTERNS.forEach(pattern => {
        const matches = content.match(pattern);
        if (matches) {
          matches.forEach(match => {
            this.statistics.vulnerabilities++;
            this.findings.high.push({
              type: 'UNSAFE_PRACTICE',
              file: filePath,
              issue: 'Osäker kodpraktik hittad',
              evidence: match,
              severity: 'HIGH',
              recommendation: 'Använd säkrare alternativ'
            });
          });
        }
      });

      // XSS risker
      SECURITY_PATTERNS.XSS_PATTERNS.forEach(pattern => {
        const matches = content.match(pattern);
        if (matches) {
          matches.forEach(match => {
            this.findings.medium.push({
              type: 'XSS_RISK',
              file: filePath,
              issue: 'Möjlig XSS-risk',
              evidence: match.substring(0, 50) + '...',
              severity: 'MEDIUM',
              recommendation: 'Validera och sanitera användarinput'
            });
          });
        }
      });
    });
  }

  // Kontrollera npm dependencies
  checkDependencyVulnerabilities() {
    log.header('DEPENDENCY SÄKERHET');

    try {
      // Kör npm audit
      const auditResult = execSync('npm audit --json', { encoding: 'utf8' });
      const audit = JSON.parse(auditResult);
      
      const vulnerabilities = audit.metadata.vulnerabilities;
      const total = vulnerabilities.total;
      
      if (total === 0) {
        log.success('Inga kända säkerhetsrisker i dependencies');
      } else {
        log.warning(`${total} säkerhetsrisker hittade i dependencies`);
        
        Object.entries(vulnerabilities).forEach(([severity, count]) => {
          if (count > 0 && severity !== 'total') {
            this.findings[severity === 'moderate' ? 'medium' : severity].push({
              type: 'DEPENDENCY_VULNERABILITY',
              file: 'package.json',
              issue: `${count} ${severity} säkerhetsrisker i dependencies`,
              evidence: `npm audit visar ${count} ${severity} vulnerabilities`,
              severity: severity.toUpperCase(),
              recommendation: 'Kör npm audit fix eller uppdatera dependencies'
            });
          }
        });
      }

      // Kontrollera deprecated packages
      const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
      const deprecatedPackages = [
        'request', 'gulp-util', 'graceful-fs', 'nomnom', 'coffee-script'
      ];

      const foundDeprecated = Object.keys(packageJson.dependencies || {})
        .filter(dep => deprecatedPackages.includes(dep));

      if (foundDeprecated.length > 0) {
        log.warning(`Deprecated packages hittade: ${foundDeprecated.join(', ')}`);
        this.findings.medium.push({
          type: 'DEPRECATED_DEPENDENCY',
          file: 'package.json',
          issue: 'Deprecated packages används',
          evidence: foundDeprecated.join(', '),
          severity: 'MEDIUM',
          recommendation: 'Ersätt med moderna alternativ'
        });
      }

    } catch (error) {
      log.warning('Kunde inte köra npm audit');
      this.findings.low.push({
        type: 'AUDIT_FAILED',
        file: 'system',
        issue: 'npm audit kunde inte köras',
        evidence: error.message,
        severity: 'LOW',
        recommendation: 'Kontrollera npm installation'
      });
    }
  }

  // Kontrollera Firebase säkerhet
  checkFirebaseSecurity() {
    log.header('FIREBASE SÄKERHET');

    // Kontrollera Firestore rules
    const firestoreRulesPath = 'firestore.rules';
    if (fs.existsSync(firestoreRulesPath)) {
      const rules = fs.readFileSync(firestoreRulesPath, 'utf8');
      
      // Kontrollera för öppna rules
      if (rules.includes('allow read, write: if true')) {
        this.findings.critical.push({
          type: 'OPEN_FIRESTORE_RULES',
          file: firestoreRulesPath,
          issue: 'Öppna Firestore-regler hittade',
          evidence: 'allow read, write: if true',
          severity: 'CRITICAL',
          recommendation: 'Implementera proper autentisering och auktorisering'
        });
      }

      // Kontrollera för testning i produktion
      if (rules.includes('request.auth.token.email.matches(".*@gmail.com")')) {
        this.findings.high.push({
          type: 'TEST_RULES_IN_PRODUCTION',
          file: firestoreRulesPath,
          issue: 'Test-regler kan vara aktiva i produktion',
          evidence: 'gmail.com email check',
          severity: 'HIGH',
          recommendation: 'Använd proper production rules'
        });
      }

      log.success('Firestore rules kontrollerade');
    } else {
      this.findings.medium.push({
        type: 'MISSING_FIRESTORE_RULES',
        file: 'system',
        issue: 'Firestore rules fil saknas',
        evidence: 'firestore.rules ej funnen',
        severity: 'MEDIUM',
        recommendation: 'Skapa och konfigurera Firestore security rules'
      });
    }

    // Kontrollera Storage rules
    const storageRulesPath = 'storage.rules';
    if (fs.existsSync(storageRulesPath)) {
      const rules = fs.readFileSync(storageRulesPath, 'utf8');
      
      if (rules.includes('allow read, write: if true')) {
        this.findings.critical.push({
          type: 'OPEN_STORAGE_RULES',
          file: storageRulesPath,
          issue: 'Öppna Storage-regler hittade',
          evidence: 'allow read, write: if true',
          severity: 'CRITICAL',
          recommendation: 'Begränsa Storage-åtkomst till autentiserade användare'
        });
      }
    }
  }

  // Kontrollera server-säkerhet
  checkServerSecurity() {
    log.header('SERVER SÄKERHET');

    const serverPath = 'server.js';
    if (fs.existsSync(serverPath)) {
      const serverCode = fs.readFileSync(serverPath, 'utf8');

      // Kontrollera CORS konfiguration
      if (!serverCode.includes('cors')) {
        this.findings.high.push({
          type: 'MISSING_CORS',
          file: serverPath,
          issue: 'CORS inte konfigurerat',
          evidence: 'Ingen CORS middleware hittad',
          severity: 'HIGH',
          recommendation: 'Konfigurera CORS för säker cross-origin requests'
        });
      }

      // Kontrollera rate limiting
      if (!serverCode.includes('rateLimit') && !serverCode.includes('rate-limit')) {
        this.findings.medium.push({
          type: 'MISSING_RATE_LIMITING',
          file: serverPath,
          issue: 'Rate limiting saknas',
          evidence: 'Ingen rate limiting middleware hittad',
          severity: 'MEDIUM',
          recommendation: 'Implementera rate limiting för API endpoints'
        });
      }

      // Kontrollera helmet
      if (!serverCode.includes('helmet')) {
        this.findings.medium.push({
          type: 'MISSING_HELMET',
          file: serverPath,
          issue: 'Helmet säkerhetsheaders saknas',
          evidence: 'Helmet middleware inte använt',
          severity: 'MEDIUM',
          recommendation: 'Använd Helmet för säkerhetsheaders'
        });
      }

      // Kontrollera HTTPS enforcement
      if (!serverCode.includes('force-ssl') && !serverCode.includes('HTTPS')) {
        this.findings.low.push({
          type: 'NO_HTTPS_ENFORCEMENT',
          file: serverPath,
          issue: 'HTTPS inte framtvingat',
          evidence: 'Ingen HTTPS enforcement hittad',
          severity: 'LOW',
          recommendation: 'Framtvinga HTTPS i produktion'
        });
      }

      log.success('Server säkerhet kontrollerad');
    }
  }

  // Kontrollera miljövariabel säkerhet
  checkEnvironmentSecurity() {
    log.header('MILJÖVARIABEL SÄKERHET');

    // Kontrollera .env exempel
    if (fs.existsSync('.env.example')) {
      const envExample = fs.readFileSync('.env.example', 'utf8');
      
      // Leta efter riktiga värden i exempel-fil
      if (envExample.includes('sk_live_') || envExample.includes('pk_live_')) {
        this.findings.critical.push({
          type: 'REAL_KEYS_IN_EXAMPLE',
          file: '.env.example',
          issue: 'Riktiga API-nycklar i exempel-fil',
          evidence: 'Live Stripe keys hittade',
          severity: 'CRITICAL',
          recommendation: 'Ta bort riktiga nycklar från .env.example'
        });
      }
    }

    // Kontrollera att .env är i .gitignore
    if (fs.existsSync('.gitignore')) {
      const gitignore = fs.readFileSync('.gitignore', 'utf8');
      
      if (!gitignore.includes('.env')) {
        this.findings.high.push({
          type: 'ENV_NOT_IGNORED',
          file: '.gitignore',
          issue: '.env inte ignorerad av git',
          evidence: '.env saknas i .gitignore',
          severity: 'HIGH',
          recommendation: 'Lägg till .env i .gitignore'
        });
      }
    }
  }

  // Kontrollera HTTPS och SSL
  checkHTTPSSecurity() {
    log.header('HTTPS & SSL SÄKERHET');

    // Kontrollera mixed content
    const filesToScan = this.getAllSourceFiles();
    
    filesToScan.forEach(filePath => {
      const content = fs.readFileSync(filePath, 'utf8');
      
      // Leta efter HTTP URLs
      const httpUrls = content.match(/http:\/\/[^\s"']+/gi);
      if (httpUrls) {
        httpUrls.forEach(url => {
          if (!url.includes('localhost')) {
            this.findings.medium.push({
              type: 'HTTP_URL_FOUND',
              file: filePath,
              issue: 'HTTP URL hittad (mixed content risk)',
              evidence: url,
              severity: 'MEDIUM',
              recommendation: 'Använd HTTPS för alla externa resurser'
            });
          }
        });
      }
    });
  }

  // Generera säkerhetsrapport
  generateSecurityReport() {
    log.header('GENERERAR SÄKERHETSRAPPORT');

    const totalFindings = Object.values(this.findings).flat().length;
    const criticalCount = this.findings.critical.length;
    const highCount = this.findings.high.length;

    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalFindings,
        critical: criticalCount,
        high: highCount,
        medium: this.findings.medium.length,
        low: this.findings.low.length,
        info: this.findings.info.length
      },
      statistics: this.statistics,
      findings: this.findings,
      recommendations: this.generateRecommendations(),
      riskScore: this.calculateRiskScore()
    };

    // Spara rapport
    const reportPath = 'security-audit-report.json';
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    log.success(`Säkerhetsrapport sparad: ${reportPath}`);
    
    return report;
  }

  // Beräkna riskpoäng
  calculateRiskScore() {
    const weights = { critical: 10, high: 5, medium: 2, low: 1, info: 0 };
    
    const score = Object.entries(this.findings).reduce((total, [severity, findings]) => {
      return total + (findings.length * weights[severity]);
    }, 0);

    let riskLevel = 'LOW';
    if (score > 50) riskLevel = 'CRITICAL';
    else if (score > 20) riskLevel = 'HIGH';
    else if (score > 10) riskLevel = 'MEDIUM';

    return { score, level: riskLevel };
  }

  // Generera rekommendationer
  generateRecommendations() {
    const recommendations = [];

    if (this.findings.critical.length > 0) {
      recommendations.push('🚨 Åtgärda KRITISKA säkerhetsrisker omedelbart före lansering');
    }

    if (this.findings.high.length > 0) {
      recommendations.push('⚠️ Åtgärda HÖGA säkerhetsrisker snarast');
    }

    if (this.statistics.secretsFound > 0) {
      recommendations.push('🔐 Flytta alla hårdkodade secrets till miljövariabler');
    }

    recommendations.push('🔒 Implementera Content Security Policy (CSP)');
    recommendations.push('🛡️ Konfigurera Web Application Firewall (WAF)');
    recommendations.push('📊 Sätt upp säkerhetsmonitoring och alerting');
    recommendations.push('🔄 Schemalägg regelbundna säkerhetsaudits');

    return recommendations;
  }

  // Hjälpfunktioner
  getAllSourceFiles() {
    const sourceFiles = [];
    const extensions = ['.js', '.jsx', '.ts', '.tsx'];
    
    // Skanna src mapp
    if (fs.existsSync('src')) {
      sourceFiles.push(...this.findFilesRecursive('src', extensions));
    }
    
    // Lägg till kritiska filer
    SECURITY_FILES.CRITICAL.forEach(file => {
      if (fs.existsSync(file)) {
        sourceFiles.push(file);
      }
    });

    SECURITY_FILES.CONFIG_FILES.forEach(file => {
      if (fs.existsSync(file)) {
        sourceFiles.push(file);
      }
    });

    return sourceFiles;
  }

  findFilesRecursive(dir, extensions) {
    let files = [];
    
    const items = fs.readdirSync(dir);
    for (const item of items) {
      const fullPath = path.join(dir, item);
      const stats = fs.statSync(fullPath);
      
      if (stats.isDirectory() && !['node_modules', '.git', 'build'].includes(item)) {
        files = files.concat(this.findFilesRecursive(fullPath, extensions));
      } else {
        const ext = path.extname(item);
        if (extensions.includes(ext)) {
          files.push(fullPath);
        }
      }
    }
    
    return files;
  }

  // Skriv ut sammanfattning
  printSummary(report) {
    log.header('SÄKERHETSAUDIT SAMMANFATTNING');

    console.log(`📊 Totalt: ${report.summary.totalFindings} säkerhetsproblem hittade`);
    console.log(`📁 Filer skannade: ${report.statistics.filesScanned}`);
    console.log(`🎯 Riskpoäng: ${report.riskScore.score} (${report.riskScore.level})`);

    if (report.summary.critical > 0) {
      log.critical(`${report.summary.critical} KRITISKA problem`);
    }
    if (report.summary.high > 0) {
      log.error(`${report.summary.high} HÖGA problem`);
    }
    if (report.summary.medium > 0) {
      log.warning(`${report.summary.medium} MEDELHÖGA problem`);
    }
    if (report.summary.low > 0) {
      log.info(`${report.summary.low} LÅGA problem`);
    }

    // Visa kritiska problem
    if (report.findings.critical.length > 0) {
      log.critical('KRITISKA PROBLEM:');
      report.findings.critical.forEach((finding, index) => {
        console.log(`  ${index + 1}. ${finding.issue} (${finding.file})`);
      });
    }

    // Ger bedömning
    if (report.summary.critical === 0 && report.summary.high === 0) {
      log.success('🎉 Applikationen kan lanseras ur säkerhetssynpunkt');
    } else {
      log.error('🚫 Åtgärda kritiska och höga säkerhetsrisker före lansering');
    }
  }

  // Huvudfunktion
  async run() {
    console.log(`${colors.cyan}${colors.bright}
╔════════════════════════════════════════════════╗
║              🔒 SECURITY AUDIT                  ║
║                                                ║
║  Omfattande säkerhetsanalys av BokaRent       ║
╚════════════════════════════════════════════════╝${colors.reset}\n`);

    // Kör alla säkerhetskontroller
    this.scanForSecrets();
    this.scanForUnsafePractices();
    this.checkDependencyVulnerabilities();
    this.checkFirebaseSecurity();
    this.checkServerSecurity();
    this.checkEnvironmentSecurity();
    this.checkHTTPSSecurity();

    // Generera och visa rapport
    const report = this.generateSecurityReport();
    this.printSummary(report);

    return report;
  }
}

// Kör audit om script körs direkt
if (require.main === module) {
  const auditor = new SecurityAuditor();
  auditor.run().catch(console.error);
}

module.exports = SecurityAuditor; 