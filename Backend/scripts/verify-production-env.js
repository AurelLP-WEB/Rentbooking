#!/usr/bin/env node
// 🔧 PRODUCTION ENVIRONMENT VERIFICATION
// Verifierar att alla miljövariabler är korrekt satta före produktionsdeploy

const fs = require('fs');
const path = require('path');

// ANSI färgkoder för output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

// Färgade konsol-funktioner
const log = {
  success: (msg) => console.log(`${colors.green}✅ ${msg}${colors.reset}`),
  error: (msg) => console.log(`${colors.red}❌ ${msg}${colors.reset}`),
  warning: (msg) => console.log(`${colors.yellow}⚠️  ${msg}${colors.reset}`),
  info: (msg) => console.log(`${colors.blue}ℹ️  ${msg}${colors.reset}`),
  critical: (msg) => console.log(`${colors.red}${colors.bright}🚨 KRITISKT: ${msg}${colors.reset}`),
  header: (msg) => console.log(`${colors.cyan}${colors.bright}\n🔧 ${msg}${colors.reset}`)
};

// Miljövariabel-definitioner
const ENV_VARS = {
  required: {
    // Miljökonfiguration
    'NODE_ENV': {
      production: 'production',
      description: 'Node environment'
    },
    'REACT_APP_ENVIRONMENT': {
      production: 'production',
      description: 'React app environment'
    },

    // Firebase frontend
    'REACT_APP_FIREBASE_API_KEY': {
      pattern: /^AIza[A-Za-z0-9_-]{35}$/,
      description: 'Firebase API key'
    },
    'REACT_APP_FIREBASE_AUTH_DOMAIN': {
      pattern: /^[a-z0-9-]+\.firebaseapp\.com$/,
      description: 'Firebase auth domain'
    },
    'REACT_APP_FIREBASE_PROJECT_ID': {
      pattern: /^[a-z0-9-]+$/,
      description: 'Firebase project ID'
    },
    'REACT_APP_FIREBASE_STORAGE_BUCKET': {
      pattern: /^[a-z0-9-]+\.appspot\.com$/,
      description: 'Firebase storage bucket'
    },
    'REACT_APP_FIREBASE_MESSAGING_SENDER_ID': {
      pattern: /^\d+$/,
      description: 'Firebase messaging sender ID'
    },
    'REACT_APP_FIREBASE_APP_ID': {
      pattern: /^1:\d+:web:[a-z0-9]+$/,
      description: 'Firebase app ID'
    },

    // Stripe
    'REACT_APP_STRIPE_PUBLISHABLE_KEY': {
      production: (val) => val.startsWith('pk_live_'),
      development: (val) => val.startsWith('pk_test_'),
      description: 'Stripe publishable key'
    },
    'STRIPE_SECRET_KEY': {
      production: (val) => val.startsWith('sk_live_'),
      development: (val) => val.startsWith('sk_test_'),
      description: 'Stripe secret key'
    },

    // API URL
    'REACT_APP_API_BASE_URL': {
      production: 'https://api.bokarent.se',
      development: /^https?:\/\/localhost:\d+$/,
      description: 'API base URL'
    }
  },

  optional: {
    // Firebase backend
    'FIREBASE_SERVICE_ACCOUNT_KEY': {
      validate: (val) => {
        try {
          const parsed = JSON.parse(val);
          return parsed.type === 'service_account' && parsed.project_id;
        } catch {
          return false;
        }
      },
      description: 'Firebase service account key (JSON)'
    },

    // Analytics
    'REACT_APP_FIREBASE_MEASUREMENT_ID': {
      pattern: /^G-[A-Z0-9]+$/,
      description: 'Firebase measurement ID'
    },
    'REACT_APP_GA_TRACKING_ID': {
      pattern: /^G-[A-Z0-9]+$/,
      description: 'Google Analytics tracking ID'
    },

    // Email
    'EMAIL_USER': {
      pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      description: 'Email user address'
    },
    'EMAIL_APP_PASSWORD': {
      minLength: 8,
      description: 'Email app password'
    },

    // EmailJS (temporärt)
    'REACT_APP_EMAILJS_SERVICE_ID': {
      pattern: /^service_[a-z0-9]+$/,
      description: 'EmailJS service ID'
    },
    'REACT_APP_EMAILJS_USER_ID': {
      pattern: /^[a-z0-9_-]+$/,
      description: 'EmailJS user ID'
    },

    // Push notifications
    'REACT_APP_FIREBASE_VAPID_KEY': {
      minLength: 80,
      description: 'Firebase VAPID key'
    },

    // Webhooks
    'STRIPE_WEBHOOK_SECRET': {
      pattern: /^whsec_[A-Za-z0-9]+$/,
      description: 'Stripe webhook secret'
    }
  }
};

// Säkerhetsvalidering
const SECURITY_CHECKS = {
  dangerousDefaults: {
    'admin123456': 'Default admin password',
    'test-key': 'Test API key',
    'localhost': 'Localhost URL i production'
  },
  
  weakPatterns: [
    { pattern: /password/i, message: 'Möjligt lösenord i miljövariabel' },
    { pattern: /secret.*test/i, message: 'Test-värde i secret' },
    { pattern: /demo|example/i, message: 'Demo/exempel värde' }
  ]
};

class ProductionEnvVerifier {
  constructor() {
    this.errors = [];
    this.warnings = [];
    this.isProduction = process.env.NODE_ENV === 'production';
  }

  // Ladda .env fil
  loadEnvFile() {
    const envPath = path.join(process.cwd(), '.env');
    
    if (!fs.existsSync(envPath)) {
      log.critical('.env fil finns inte!');
      process.exit(1);
    }

    const envContent = fs.readFileSync(envPath, 'utf8');
    const envVars = {};
    
    envContent.split('\n').forEach(line => {
      const match = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
      if (match) {
        envVars[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
      }
    });

    return envVars;
  }

  // Validera enskild miljövariabel
  validateEnvVar(name, config, value, environment) {
    if (!value) {
      return { valid: false, message: 'Saknas' };
    }

    // Kontrollera produktions-specifika värden
    if (config.production && environment === 'production') {
      if (typeof config.production === 'string') {
        if (value !== config.production) {
          return { valid: false, message: `Förväntat: ${config.production}` };
        }
      } else if (typeof config.production === 'function') {
        if (!config.production(value)) {
          return { valid: false, message: 'Ogiltigt produktionsvärde' };
        }
      }
    }

    // Kontrollera utvecklings-specifika värden
    if (config.development && environment === 'development') {
      if (config.development instanceof RegExp) {
        if (!config.development.test(value)) {
          return { valid: false, message: 'Ogiltigt utvecklingsvärde' };
        }
      } else if (typeof config.development === 'function') {
        if (!config.development(value)) {
          return { valid: false, message: 'Ogiltigt utvecklingsvärde' };
        }
      }
    }

    // Generisk pattern-validering
    if (config.pattern && !config.pattern.test(value)) {
      return { valid: false, message: 'Ogiltigt format' };
    }

    // Custom validering
    if (config.validate && !config.validate(value)) {
      return { valid: false, message: 'Validering misslyckades' };
    }

    // Längdkontroll
    if (config.minLength && value.length < config.minLength) {
      return { valid: false, message: `För kort (min ${config.minLength})` };
    }

    return { valid: true, message: 'OK' };
  }

  // Säkerhetskontroller
  performSecurityChecks(envVars) {
    log.header('SÄKERHETSKONTROLLER');

    // Kontrollera farliga defaults
    Object.entries(envVars).forEach(([key, value]) => {
      Object.entries(SECURITY_CHECKS.dangerousDefaults).forEach(([dangerous, description]) => {
        if (value.includes(dangerous)) {
          this.errors.push(`${key}: ${description} hittad`);
          log.error(`${key}: ${description}`);
        }
      });

      // Kontrollera svaga mönster
      SECURITY_CHECKS.weakPatterns.forEach(({ pattern, message }) => {
        if (pattern.test(value)) {
          this.warnings.push(`${key}: ${message}`);
          log.warning(`${key}: ${message}`);
        }
      });
    });

    // Kontrollera admin-lösenord specifikt
    if (envVars.ADMIN_PASSWORD === 'admin123456') {
      this.errors.push('KRITISKT: Admin-lösenord är fortfarande default!');
      log.critical('Admin-lösenord måste bytas från admin123456');
    }
  }

  // Huvudvalidering
  verify() {
    log.header('PRODUKTIONSMILJÖ VERIFIERING');
    
    const envVars = this.loadEnvFile();
    const environment = envVars.NODE_ENV || 'development';
    
    log.info(`Miljö: ${environment}`);
    log.info(`Totalt ${Object.keys(envVars).length} miljövariabler hittade\n`);

    // Validera obligatoriska variabler
    log.header('OBLIGATORISKA MILJÖVARIABLER');
    Object.entries(ENV_VARS.required).forEach(([name, config]) => {
      const value = envVars[name];
      const result = this.validateEnvVar(name, config, value, environment);
      
      if (result.valid) {
        log.success(`${name}: ${result.message}`);
      } else {
        this.errors.push(`${name}: ${result.message}`);
        log.error(`${name}: ${result.message}`);
      }
    });

    // Validera valfria variabler
    log.header('VALFRIA MILJÖVARIABLER');
    Object.entries(ENV_VARS.optional).forEach(([name, config]) => {
      const value = envVars[name];
      
      if (!value) {
        log.warning(`${name}: Inte satt (${config.description})`);
        return;
      }

      const result = this.validateEnvVar(name, config, value, environment);
      
      if (result.valid) {
        log.success(`${name}: ${result.message}`);
      } else {
        this.warnings.push(`${name}: ${result.message}`);
        log.warning(`${name}: ${result.message}`);
      }
    });

    // Säkerhetskontroller
    this.performSecurityChecks(envVars);

    // Summering
    this.printSummary();
    
    return {
      success: this.errors.length === 0,
      errors: this.errors,
      warnings: this.warnings
    };
  }

  printSummary() {
    log.header('SAMMANFATTNING');
    
    if (this.errors.length === 0) {
      log.success('Alla obligatoriska kontroller godkända!');
    } else {
      log.error(`${this.errors.length} kritiska fel hittade:`);
      this.errors.forEach(error => log.error(`  • ${error}`));
    }

    if (this.warnings.length > 0) {
      log.warning(`${this.warnings.length} varningar:`);
      this.warnings.forEach(warning => log.warning(`  • ${warning}`));
    }

    if (this.errors.length === 0 && this.warnings.length === 0) {
      log.success('\n🎉 Miljöverifiering GODKÄND - Redo för produktion!');
    } else if (this.errors.length > 0) {
      log.critical('\n🚨 Miljöverifiering MISSLYCKADES - Åtgärda fel före deploy!');
      process.exit(1);
    } else {
      log.warning('\n⚠️ Miljöverifiering delvis godkänd - Granska varningar');
    }
  }
}

// Kör verifiering om detta script körs direkt
if (require.main === module) {
  const verifier = new ProductionEnvVerifier();
  verifier.verify();
}

module.exports = ProductionEnvVerifier; 