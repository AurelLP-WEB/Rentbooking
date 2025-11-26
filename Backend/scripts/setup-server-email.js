#!/usr/bin/env node
// 📧 SERVER-SIDE EMAIL SETUP
// Implementerar robust server-side email system för att ersätta EmailJS

const fs = require('fs');
const path = require('path');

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
  header: (msg) => console.log(`${colors.cyan}${colors.bright}\n📧 ${msg}${colors.reset}`)
};

class ServerEmailSetup {
  constructor() {
    this.templatesDir = path.join(process.cwd(), 'src', 'email-templates');
    this.utilsDir = path.join(process.cwd(), 'src', 'utils');
  }

  // Skapa email-templates mapp och filer
  createEmailTemplates() {
    log.header('SKAPAR EMAIL-TEMPLATES');

    // Skapa mapp
    if (!fs.existsSync(this.templatesDir)) {
      fs.mkdirSync(this.templatesDir, { recursive: true });
      log.success('Email-templates mapp skapad');
    }

    // Booking confirmation template
    const bookingTemplate = `<!DOCTYPE html>
<html lang="sv">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bokningsbekräftelse - BokaRent</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
        .booking-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
        .button { display: inline-block; background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
        .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎉 Bokningsbekräftelse</h1>
            <p>Tack för din bokning hos {{companyName}}!</p>
        </div>
        <div class="content">
            <p>Hej {{customerName}},</p>
            <p>Vi har tagit emot din bokning och bekräftar följande:</p>
            
            <div class="booking-details">
                <h3>📋 Bokningsdetaljer</h3>
                <p><strong>Tjänst:</strong> {{serviceName}}</p>
                <p><strong>Företag:</strong> {{companyName}}</p>
                <p><strong>Datum:</strong> {{bookingDate}}</p>
                <p><strong>Tid:</strong> {{bookingTime}}</p>
                <p><strong>Pris:</strong> {{price}} kr</p>
                <p><strong>Boknings-ID:</strong> {{bookingId}}</p>
                {{#if notes}}<p><strong>Anteckningar:</strong> {{notes}}</p>{{/if}}
            </div>

            <p>Vi kommer att kontakta dig om det skulle uppstå några ändringar.</p>
            
            <a href="{{bookingUrl}}" class="button">Visa bokning</a>
            
            <h3>📞 Kontaktinformation</h3>
            <p><strong>{{companyName}}</strong><br>
            {{#if companyPhone}}Telefon: {{companyPhone}}<br>{{/if}}
            {{#if companyEmail}}Email: {{companyEmail}}<br>{{/if}}
            {{#if companyAddress}}Adress: {{companyAddress}}{{/if}}</p>
        </div>
        <div class="footer">
            <p>Detta är ett automatiskt meddelande från BokaRent<br>
            <a href="{{siteUrl}}">bokarent.se</a> | <a href="{{supportUrl}}">Kundtjänst</a></p>
        </div>
    </div>
</body>
</html>`;

    // Payment confirmation template
    const paymentTemplate = `<!DOCTYPE html>
<html lang="sv">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Betalningsbekräftelse - BokaRent</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
        .payment-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #10b981; }
        .receipt { background: #e6fffa; padding: 15px; border-radius: 6px; margin: 20px 0; }
        .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>💳 Betalning Genomförd</h1>
            <p>Din betalning har behandlats framgångsrikt!</p>
        </div>
        <div class="content">
            <p>Hej {{customerName}},</p>
            <p>Vi har tagit emot din betalning för din bokning.</p>
            
            <div class="payment-details">
                <h3>💰 Betalningsdetaljer</h3>
                <p><strong>Belopp:</strong> {{amount}} kr</p>
                <p><strong>Betalningsmetod:</strong> {{paymentMethod}}</p>
                <p><strong>Transaktions-ID:</strong> {{transactionId}}</p>
                <p><strong>Datum:</strong> {{paymentDate}}</p>
                <p><strong>Status:</strong> Genomförd</p>
            </div>

            <div class="receipt">
                <h3>🧾 Kvitto</h3>
                <p><strong>Tjänst:</strong> {{serviceName}}</p>
                <p><strong>Företag:</strong> {{companyName}}</p>
                <p><strong>Bokningsdatum:</strong> {{bookingDate}}</p>
                <p><strong>Boknings-ID:</strong> {{bookingId}}</p>
            </div>

            <p>Detta kvitto kan användas för skatteändamål och bokföring.</p>
        </div>
        <div class="footer">
            <p>Detta är ett automatiskt meddelande från BokaRent<br>
            <a href="{{siteUrl}}">bokarent.se</a> | <a href="{{supportUrl}}">Kundtjänst</a></p>
        </div>
    </div>
</body>
</html>`;

    // Reminder template
    const reminderTemplate = `<!DOCTYPE html>
<html lang="sv">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Påminnelse - BokaRent</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
        .reminder-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f59e0b; }
        .button { display: inline-block; background: #f59e0b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
        .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>⏰ Påminnelse</h1>
            <p>Din bokning är imorgon!</p>
        </div>
        <div class="content">
            <p>Hej {{customerName}},</p>
            <p>Vi vill påminna dig om din kommande bokning:</p>
            
            <div class="reminder-details">
                <h3>📅 Bokningsdetaljer</h3>
                <p><strong>Tjänst:</strong> {{serviceName}}</p>
                <p><strong>Företag:</strong> {{companyName}}</p>
                <p><strong>Datum:</strong> {{bookingDate}}</p>
                <p><strong>Tid:</strong> {{bookingTime}}</p>
                <p><strong>Adress:</strong> {{serviceAddress}}</p>
            </div>

            <p>Om du behöver ändra eller avboka din bokning, kontakta oss så snart som möjligt.</p>
            
            <a href="{{bookingUrl}}" class="button">Hantera bokning</a>
            
            <h3>📞 Kontakta företaget</h3>
            <p><strong>{{companyName}}</strong><br>
            {{#if companyPhone}}Telefon: {{companyPhone}}<br>{{/if}}
            {{#if companyEmail}}Email: {{companyEmail}}{{/if}}</p>
        </div>
        <div class="footer">
            <p>Detta är ett automatiskt meddelande från BokaRent<br>
            <a href="{{siteUrl}}">bokarent.se</a> | <a href="{{unsubscribeUrl}}">Avsluta påminnelser</a></p>
        </div>
    </div>
</body>
</html>`;

    // Spara templates
    const templates = {
      'booking-confirmation.html': bookingTemplate,
      'payment-confirmation.html': paymentTemplate,
      'booking-reminder.html': reminderTemplate
    };

    Object.entries(templates).forEach(([filename, content]) => {
      const filepath = path.join(this.templatesDir, filename);
      fs.writeFileSync(filepath, content);
      log.success(`Template skapad: ${filename}`);
    });
  }

  // Skapa server-side email service
  createEmailService() {
    log.header('SKAPAR EMAIL SERVICE');

    const emailServiceContent = `// 📧 SERVER-SIDE EMAIL SERVICE
// Robust email-hantering med templates och error handling

const nodemailer = require('nodemailer');
const handlebars = require('handlebars');
const fs = require('fs').promises;
const path = require('path');

// Email konfiguration
const EMAIL_CONFIG = {
  service: 'gmail', // Kan ändras till SendGrid, AWS SES, etc.
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD
  },
  from: {
    name: 'BokaRent',
    address: process.env.EMAIL_USER || 'noreply@bokarent.se'
  },
  templates: {
    dir: path.join(__dirname, '..', 'email-templates'),
    booking: 'booking-confirmation.html',
    payment: 'payment-confirmation.html', 
    reminder: 'booking-reminder.html'
  }
};

class EmailService {
  constructor() {
    this.transporter = null;
    this.templates = new Map();
    this.initialized = false;
  }

  // Initiera email service
  async initialize() {
    if (this.initialized) return;

    try {
      // Skapa nodemailer transporter
      this.transporter = nodemailer.createTransporter(EMAIL_CONFIG);

      // Verifiera anslutning
      await this.transporter.verify();
      console.log('📧 Email service ansluten');

      // Ladda templates
      await this.loadTemplates();
      
      this.initialized = true;
      
    } catch (error) {
      console.error('❌ Email service initialization failed:', error);
      throw error;
    }
  }

  // Ladda email templates
  async loadTemplates() {
    try {
      const templatesDir = EMAIL_CONFIG.templates.dir;
      
      for (const [key, filename] of Object.entries(EMAIL_CONFIG.templates)) {
        if (typeof filename === 'string') {
          const templatePath = path.join(templatesDir, filename);
          const templateContent = await fs.readFile(templatePath, 'utf8');
          const compiledTemplate = handlebars.compile(templateContent);
          this.templates.set(key, compiledTemplate);
        }
      }
      
      console.log(\`📧 \${this.templates.size} email templates laddade\`);
      
    } catch (error) {
      console.error('❌ Template loading failed:', error);
      throw error;
    }
  }

  // Skicka email med template
  async sendTemplateEmail(templateName, to, subject, data) {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      const template = this.templates.get(templateName);
      if (!template) {
        throw new Error(\`Template '\${templateName}' hittades inte\`);
      }

      // Kompilera template med data
      const html = template({
        ...data,
        siteUrl: process.env.REACT_APP_SITE_URL || 'https://bokarent.se',
        supportUrl: process.env.REACT_APP_SUPPORT_URL || 'https://bokarent.se/kontakt',
        year: new Date().getFullYear()
      });

      // Email options
      const mailOptions = {
        from: \`\${EMAIL_CONFIG.from.name} <\${EMAIL_CONFIG.from.address}>\`,
        to,
        subject,
        html,
        // Lägg till text-version för bättre deliverability
        text: this.htmlToText(html)
      };

      // Skicka email
      const result = await this.transporter.sendMail(mailOptions);
      
      console.log(\`📧 Email skickat till \${to}: \${subject}\`);
      return result;
      
    } catch (error) {
      console.error(\`❌ Email sending failed to \${to}:\`, error);
      throw error;
    }
  }

  // Bokningsbekräftelse
  async sendBookingConfirmation(bookingData) {
    const { 
      customerName, 
      customerEmail, 
      serviceName, 
      companyName,
      bookingDate,
      bookingTime,
      price,
      bookingId,
      notes
    } = bookingData;

    return await this.sendTemplateEmail(
      'booking',
      customerEmail,
      \`Bokningsbekräftelse - \${serviceName}\`,
      {
        customerName,
        serviceName,
        companyName,
        bookingDate,
        bookingTime,
        price,
        bookingId,
        notes,
        bookingUrl: \`\${process.env.REACT_APP_SITE_URL}/mina-bokningar\`
      }
    );
  }

  // Betalningsbekräftelse
  async sendPaymentConfirmation(paymentData) {
    const {
      customerName,
      customerEmail,
      amount,
      paymentMethod,
      transactionId,
      serviceName,
      companyName,
      bookingDate,
      bookingId
    } = paymentData;

    return await this.sendTemplateEmail(
      'payment',
      customerEmail,
      \`Betalningsbekräftelse - \${amount} kr\`,
      {
        customerName,
        amount,
        paymentMethod,
        transactionId,
        paymentDate: new Date().toLocaleDateString('sv-SE'),
        serviceName,
        companyName,
        bookingDate,
        bookingId
      }
    );
  }

  // Påminnelse
  async sendBookingReminder(reminderData) {
    const {
      customerName,
      customerEmail,
      serviceName,
      companyName,
      bookingDate,
      bookingTime,
      serviceAddress,
      bookingId
    } = reminderData;

    return await this.sendTemplateEmail(
      'reminder',
      customerEmail,
      \`Påminnelse: \${serviceName} imorgon\`,
      {
        customerName,
        serviceName,
        companyName,
        bookingDate,
        bookingTime,
        serviceAddress,
        bookingUrl: \`\${process.env.REACT_APP_SITE_URL}/mina-bokningar\`,
        unsubscribeUrl: \`\${process.env.REACT_APP_SITE_URL}/unsubscribe?id=\${bookingId}\`
      }
    );
  }

  // Konvertera HTML till text (enkel implementation)
  htmlToText(html) {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/\\s+/g, ' ')
      .trim();
  }

  // Test email-funktionalitet
  async sendTestEmail(to) {
    const testData = {
      customerName: 'Test Kund',
      customerEmail: to,
      serviceName: 'Test Städning',
      companyName: 'Test Företag AB',
      bookingDate: '2024-01-15',
      bookingTime: '10:00',
      price: 500,
      bookingId: 'TEST123',
      notes: 'Detta är ett test-email'
    };

    return await this.sendBookingConfirmation(testData);
  }
}

// Skapa global instans
const emailService = new EmailService();

module.exports = {
  EmailService,
  emailService
};`;

    // Spara email service
    const emailServicePath = path.join(this.utilsDir, 'serverEmailService.js');
    fs.writeFileSync(emailServicePath, emailServiceContent);
    log.success('Email service skapad: serverEmailService.js');
  }

  // Skapa endpoint för server.js
  createServerEndpoints() {
    log.header('SKAPAR SERVER ENDPOINTS');

    const serverEndpointsContent = `
// 📧 EMAIL ENDPOINTS - Lägg till i server.js

const { emailService } = require('./src/utils/serverEmailService');

// Initialize email service
emailService.initialize().catch(console.error);

// Send booking confirmation email
app.post("/api/emails/booking-confirmation", authenticateUser, async (req, res) => {
  try {
    const { bookingData } = req.body;
    
    // Validera required fields
    const required = ['customerName', 'customerEmail', 'serviceName', 'companyName'];
    const missing = required.filter(field => !bookingData[field]);
    
    if (missing.length > 0) {
      return res.status(400).json({
        success: false,
        error: \`Missing required fields: \${missing.join(', ')}\`
      });
    }

    await emailService.sendBookingConfirmation(bookingData);
    
    res.json({
      success: true,
      message: 'Booking confirmation email sent'
    });
    
  } catch (error) {
    console.error('Booking confirmation email error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send booking confirmation email'
    });
  }
});

// Send payment confirmation email
app.post("/api/emails/payment-confirmation", authenticateUser, async (req, res) => {
  try {
    const { paymentData } = req.body;
    
    await emailService.sendPaymentConfirmation(paymentData);
    
    res.json({
      success: true,
      message: 'Payment confirmation email sent'
    });
    
  } catch (error) {
    console.error('Payment confirmation email error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send payment confirmation email'
    });
  }
});

// Send booking reminder email
app.post("/api/emails/booking-reminder", authenticateUser, async (req, res) => {
  try {
    const { reminderData } = req.body;
    
    await emailService.sendBookingReminder(reminderData);
    
    res.json({
      success: true,
      message: 'Booking reminder email sent'
    });
    
  } catch (error) {
    console.error('Booking reminder email error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send booking reminder email'
    });
  }
});

// Test email endpoint (development only)
if (process.env.NODE_ENV === 'development') {
  app.post("/api/emails/test", authenticateUser, async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({
          success: false,
          error: 'Email address required'
        });
      }

      await emailService.sendTestEmail(email);
      
      res.json({
        success: true,
        message: \`Test email sent to \${email}\`
      });
      
    } catch (error) {
      console.error('Test email error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to send test email'
      });
    }
  });
}`;

    // Spara endpoints
    const endpointsPath = path.join(process.cwd(), 'email-endpoints.js');
    fs.writeFileSync(endpointsPath, serverEndpointsContent);
    log.success('Server endpoints skapad: email-endpoints.js');
  }

  // Uppdatera package.json dependencies
  updateDependencies() {
    log.header('UPPDATERAR DEPENDENCIES');

    const packageJsonPath = path.join(process.cwd(), 'package.json');
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

    // Lägg till email dependencies
    const newDependencies = {
      'nodemailer': '^6.9.8',
      'handlebars': '^4.7.8'
    };

    packageJson.dependencies = {
      ...packageJson.dependencies,
      ...newDependencies
    };

    fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2));
    log.success('Dependencies tillagda i package.json');
    log.info('Kör "npm install" för att installera nya dependencies');
  }

  // Skapa migration guide
  createMigrationGuide() {
    log.header('SKAPAR MIGRATION GUIDE');

    const migrationGuideContent = `# 📧 Email System Migration Guide

## Steg för att migrera från EmailJS till server-side emails

### 1. Installera Dependencies
\`\`\`bash
npm install nodemailer handlebars
\`\`\`

### 2. Konfigurera Gmail App Password
1. Gå till Google Account Settings
2. Aktivera 2-Factor Authentication
3. Generera App Password för "Mail"
4. Sätt EMAIL_APP_PASSWORD miljövariabel

### 3. Uppdatera server.js
Lägg till innehållet från \`email-endpoints.js\` i \`server.js\`

### 4. Testa Email System
\`\`\`bash
# Starta server
npm run server

# Testa email (från annan terminal)
curl -X POST http://localhost:5000/api/emails/test \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -d '{"email":"test@example.com"}'
\`\`\`

### 5. Uppdatera Frontend
Ersätt EmailJS-anrop med fetch till nya endpoints:

\`\`\`javascript
// Gammal EmailJS kod
await emailjs.send(serviceId, templateId, data);

// Ny server-side kod
await fetch('/api/emails/booking-confirmation', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': \`Bearer \${token}\`
  },
  body: JSON.stringify({ bookingData })
});
\`\`\`

### 6. Ta bort EmailJS
\`\`\`bash
npm uninstall @emailjs/browser
\`\`\`

### 7. Uppdatera miljövariabler
Ta bort:
- REACT_APP_EMAILJS_SERVICE_ID
- REACT_APP_EMAILJS_USER_ID
- Alla EMAILJS_TEMPLATE_ID variabler

Lägg till:
- EMAIL_USER=your-email@gmail.com
- EMAIL_APP_PASSWORD=your-app-password

## Fördelar med server-side emails
- 🔒 Säkrare (inte exponerat i frontend)
- 📊 Bättre tracking och logging
- 🎨 Rikare templates med Handlebars
- 💳 Inga begränsningar eller kostnader
- 📈 Bättre deliverability rates
`;

    const migrationGuidePath = path.join(process.cwd(), 'EMAIL_MIGRATION_GUIDE.md');
    fs.writeFileSync(migrationGuidePath, migrationGuideContent);
    log.success('Migration guide skapad: EMAIL_MIGRATION_GUIDE.md');
  }

  // Huvudfunktion
  run() {
    log.header('EMAIL SYSTEM SETUP');
    
    console.log(`${colors.cyan}${colors.bright}
╔════════════════════════════════════════════════╗
║          📧 SERVER-SIDE EMAIL SETUP            ║
║                                                ║
║  Detta script skapar ett robust server-side   ║
║  email system för att ersätta EmailJS         ║
╚════════════════════════════════════════════════╝${colors.reset}\n`);

    try {
      this.createEmailTemplates();
      this.createEmailService();
      this.createServerEndpoints();
      this.updateDependencies();
      this.createMigrationGuide();

      log.success('\n🎉 Email system setup komplett!');
      log.info('\nNästa steg:');
      log.info('1. Kör "npm install" för nya dependencies');
      log.info('2. Konfigurera EMAIL_USER och EMAIL_APP_PASSWORD');
      log.info('3. Läs EMAIL_MIGRATION_GUIDE.md för migration');
      log.info('4. Testa med /api/emails/test endpoint');

    } catch (error) {
      log.error(`Setup misslyckades: ${error.message}`);
      process.exit(1);
    }
  }
}

// Kör setup om script körs direkt
if (require.main === module) {
  const setup = new ServerEmailSetup();
  setup.run();
}

module.exports = ServerEmailSetup; 