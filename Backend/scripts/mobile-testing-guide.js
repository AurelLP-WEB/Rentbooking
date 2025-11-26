#!/usr/bin/env node
// 📱 MOBILE TESTING GUIDE & TOOLS
// Omfattande guide för att testa BokaRent på mobila enheter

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
  header: (msg) => console.log(`${colors.cyan}${colors.bright}\n📱 ${msg}${colors.reset}`)
};

// Enheter att testa
const TEST_DEVICES = {
  PHONES: [
    { name: 'iPhone 14 Pro', width: 393, height: 852, pixelRatio: 3, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15' },
    { name: 'iPhone 13', width: 390, height: 844, pixelRatio: 3, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15' },
    { name: 'iPhone SE', width: 375, height: 667, pixelRatio: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15' },
    { name: 'Samsung Galaxy S22', width: 360, height: 780, pixelRatio: 3, userAgent: 'Mozilla/5.0 (Linux; Android 12; SM-G906N) AppleWebKit/537.36' },
    { name: 'Samsung Galaxy A52', width: 360, height: 740, pixelRatio: 2.75, userAgent: 'Mozilla/5.0 (Linux; Android 11; SM-A525F) AppleWebKit/537.36' },
    { name: 'Google Pixel 6', width: 393, height: 851, pixelRatio: 2.75, userAgent: 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36' },
    { name: 'OnePlus 9', width: 360, height: 780, pixelRatio: 3, userAgent: 'Mozilla/5.0 (Linux; Android 11; LE2117) AppleWebKit/537.36' }
  ],
  
  TABLETS: [
    { name: 'iPad Air', width: 820, height: 1180, pixelRatio: 2, userAgent: 'Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X) AppleWebKit/605.1.15' },
    { name: 'iPad Mini', width: 768, height: 1024, pixelRatio: 2, userAgent: 'Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X) AppleWebKit/605.1.15' },
    { name: 'Samsung Galaxy Tab S8', width: 753, height: 1037, pixelRatio: 2.4, userAgent: 'Mozilla/5.0 (Linux; Android 12; SM-X706B) AppleWebKit/537.36' }
  ]
};

// Test scenarios
const TEST_SCENARIOS = {
  RESPONSIVE_DESIGN: {
    name: 'Responsiv Design',
    tests: [
      'Layout anpassning till skärmstorlek',
      'Navigation fungerar på touch',
      'Bilder skalas korrekt',
      'Text är läsbar utan zoom',
      'Knappar har tillräcklig touch-area (44px minimum)'
    ]
  },
  
  PERFORMANCE: {
    name: 'Prestanda',
    tests: [
      'Laddningstid < 3 sekunder på 3G',
      'Scroll-prestanda är smooth',
      'Inga memory leaks vid längre användning',
      'Battery drain är rimlig',
      'App fungerar offline (PWA)'
    ]
  },
  
  FUNCTIONALITY: {
    name: 'Funktionalitet',
    tests: [
      'Alla formulär fungerar med touch',
      'Datum/tid-picker fungerar',
      'Fil-uppladdning fungerar',
      'Geolocation fungerar',
      'Push-notifikationer fungerar',
      'Betalning fungerar',
      'Kamera-integration (profil/tjänstbilder)'
    ]
  },
  
  USABILITY: {
    name: 'Användbarhet',
    tests: [
      'Navigation är intuitiv',
      'Swipe-gester fungerar',
      'Pull-to-refresh fungerar',
      'Error-meddelanden är tydliga',
      'Loading-states är informativa',
      'Accessibility (screen readers)'
    ]
  },
  
  SECURITY: {
    name: 'Säkerhet',
    tests: [
      'HTTPS används överallt',
      'Känslig data lagras säkert',
      'Sessions hanteras korrekt',
      'Deep links är säkra',
      'App permissions är minimala'
    ]
  }
};

class MobileTestingManager {
  constructor() {
    this.testResultsDir = path.join(process.cwd(), 'mobile-test-results');
    this.screenshotsDir = path.join(this.testResultsDir, 'screenshots');
  }

  // Skapa test-miljö
  setupTestEnvironment() {
    log.header('SKAPAR MOBIL TEST-MILJÖ');

    // Skapa mappar
    [this.testResultsDir, this.screenshotsDir].forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        log.success(`Mapp skapad: ${path.basename(dir)}`);
      }
    });

    // Skapa device testing script
    this.createDeviceTestScript();
    
    // Skapa responsive testing HTML
    this.createResponsiveTestPage();
    
    // Skapa mobile-specific test checklist
    this.createMobileChecklistHTML();
  }

  // Skapa device testing script
  createDeviceTestScript() {
    const puppeteerScript = `// 📱 AUTOMATED MOBILE DEVICE TESTING
// Använder Puppeteer för att simulera olika enheter

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const devices = ${JSON.stringify(TEST_DEVICES, null, 2)};

const testUrls = [
  'http://localhost:3000',
  'http://localhost:3000/sok',
  'http://localhost:3000/tjanster',
  'http://localhost:3000/kontakt',
  'http://localhost:3000/registrera'
];

async function runMobileTests() {
  console.log('🚀 Startar mobil enhetstester...');
  
  const browser = await puppeteer.launch({
    headless: false, // Visa browser för manuell inspektion
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const results = [];

  // Testa alla enheter
  for (const category in devices) {
    for (const device of devices[category]) {
      console.log(\`📱 Testar: \${device.name}\`);
      
      const page = await browser.newPage();
      
      // Emulera enhet
      await page.emulate({
        viewport: {
          width: device.width,
          height: device.height,
          deviceScaleFactor: device.pixelRatio,
          isMobile: true,
          hasTouch: true,
          isLandscape: false
        },
        userAgent: device.userAgent
      });

      const deviceResults = {
        device: device.name,
        category,
        tests: []
      };

      // Testa alla URLs
      for (const url of testUrls) {
        console.log(\`  🔍 Testar URL: \${url}\`);
        
        const startTime = Date.now();
        
        try {
          await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
          
          const loadTime = Date.now() - startTime;
          
          // Ta screenshot
          const screenshotPath = \`screenshots/\${device.name.replace(/\\s+/g, '_')}_\${new URL(url).pathname.replace(/\\//g, '_') || 'home'}.png\`;
          await page.screenshot({ 
            path: screenshotPath,
            fullPage: true 
          });

          // Kör accessibility audit
          const accessibilityIssues = await page.evaluate(() => {
            // Simplified accessibility check
            const issues = [];
            
            // Check for images without alt text
            const images = document.querySelectorAll('img:not([alt])');
            if (images.length > 0) {
              issues.push(\`\${images.length} bilder saknar alt-text\`);
            }
            
            // Check for buttons/links without proper labels
            const unlabeledButtons = document.querySelectorAll('button:not([aria-label]):not([title])');
            if (unlabeledButtons.length > 0) {
              issues.push(\`\${unlabeledButtons.length} knappar saknar etiketter\`);
            }
            
            return issues;
          });

          // Performance metrics
          const metrics = await page.metrics();
          
          deviceResults.tests.push({
            url,
            loadTime,
            screenshot: screenshotPath,
            accessibilityIssues,
            metrics: {
              JSHeapUsedSize: Math.round(metrics.JSHeapUsedSize / 1024 / 1024), // MB
              JSHeapTotalSize: Math.round(metrics.JSHeapTotalSize / 1024 / 1024), // MB
              JSEventListeners: metrics.JSEventListeners
            },
            passed: loadTime < 5000 && accessibilityIssues.length === 0
          });

        } catch (error) {
          deviceResults.tests.push({
            url,
            error: error.message,
            passed: false
          });
        }
      }

      results.push(deviceResults);
      await page.close();
    }
  }

  await browser.close();

  // Spara resultat
  const reportPath = \`mobile-test-results/test-report-\${Date.now()}.json\`;
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));
  
  console.log(\`✅ Mobiltester slutförda. Rapport: \${reportPath}\`);
  
  // Generera HTML rapport
  generateHTMLReport(results);
}

function generateHTMLReport(results) {
  const html = \`<!DOCTYPE html>
<html>
<head>
  <title>BokaRent Mobile Test Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; }
    .device { border: 1px solid #ddd; margin: 20px 0; padding: 15px; }
    .passed { color: green; }
    .failed { color: red; }
    .screenshot { max-width: 200px; margin: 10px 0; }
  </style>
</head>
<body>
  <h1>📱 BokaRent Mobile Test Report</h1>
  <p>Generated: \${new Date().toLocaleString()}</p>
  
  \${results.map(device => \`
    <div class="device">
      <h2>\${device.device} (\${device.category})</h2>
      \${device.tests.map(test => \`
        <div>
          <h3>\${test.url} <span class="\${test.passed ? 'passed' : 'failed'}">\${test.passed ? '✅' : '❌'}</span></h3>
          \${test.loadTime ? \`<p>Load time: \${test.loadTime}ms</p>\` : ''}
          \${test.screenshot ? \`<img src="\${test.screenshot}" class="screenshot" alt="Screenshot">\` : ''}
          \${test.accessibilityIssues?.length ? \`<p>Accessibility: \${test.accessibilityIssues.join(', ')}</p>\` : ''}
          \${test.error ? \`<p class="failed">Error: \${test.error}</p>\` : ''}
        </div>
      \`).join('')}
    </div>
  \`).join('')}
</body>
</html>\`;

  fs.writeFileSync('mobile-test-results/mobile-report.html', html);
  console.log('📄 HTML rapport genererad: mobile-test-results/mobile-report.html');
}

// Kör tester
if (require.main === module) {
  runMobileTests().catch(console.error);
}

module.exports = { runMobileTests };`;

    fs.writeFileSync(path.join(this.testResultsDir, 'device-testing.js'), puppeteerScript);
    log.success('Device testing script skapat');
  }

  // Skapa responsiv test-sida
  createResponsiveTestPage() {
    const responsiveHTML = `<!DOCTYPE html>
<html lang="sv">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>BokaRent Responsive Testing</title>
    <style>
        * { box-sizing: border-box; }
        body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0; 
            padding: 20px;
            background: #f5f5f5;
        }
        .container { max-width: 1200px; margin: 0 auto; }
        .device-frame {
            background: white;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.1);
            margin: 20px 0;
            overflow: hidden;
        }
        .device-header {
            background: #333;
            color: white;
            padding: 15px 20px;
            font-weight: bold;
        }
        .device-content {
            height: 600px;
            position: relative;
        }
        .device-iframe {
            width: 100%;
            height: 100%;
            border: none;
            transform-origin: top left;
        }
        .controls {
            background: white;
            padding: 20px;
            border-radius: 8px;
            margin-bottom: 20px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .device-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 20px;
        }
        select, input, button {
            padding: 10px;
            margin: 5px;
            border: 1px solid #ddd;
            border-radius: 4px;
        }
        button {
            background: #007cba;
            color: white;
            cursor: pointer;
        }
        button:hover { background: #005a82; }
        .info {
            background: #e3f2fd;
            padding: 15px;
            border-radius: 4px;
            margin: 10px 0;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>📱 BokaRent Responsive Testing</h1>
        
        <div class="controls">
            <label>Test URL:</label>
            <input type="url" id="testUrl" value="http://localhost:3000" style="width: 300px;">
            <button onclick="updateAllFrames()">Uppdatera alla</button>
            <button onclick="takeScreenshots()">Ta screenshots</button>
            
            <div class="info">
                <strong>💡 Tips:</strong> Testa navigering, formulär, och interaktiva element på varje enhet.
                Kontrollera att text är läsbar och knappar är tillräckligt stora för touch.
            </div>
        </div>

        <div class="device-grid">
            ${TEST_DEVICES.PHONES.map(device => `
                <div class="device-frame">
                    <div class="device-header">
                        📱 ${device.name} (${device.width}×${device.height})
                    </div>
                    <div class="device-content">
                        <iframe 
                            class="device-iframe" 
                            data-device="${device.name}"
                            data-width="${device.width}"
                            data-height="${device.height}"
                            data-pixel-ratio="${device.pixelRatio}"
                            src="http://localhost:3000"
                            style="transform: scale(${Math.min(280/device.width, 580/device.height)});"
                        ></iframe>
                    </div>
                </div>
            `).join('')}
            
            ${TEST_DEVICES.TABLETS.map(device => `
                <div class="device-frame">
                    <div class="device-header">
                        📱 ${device.name} (${device.width}×${device.height})
                    </div>
                    <div class="device-content">
                        <iframe 
                            class="device-iframe" 
                            data-device="${device.name}"
                            data-width="${device.width}"
                            data-height="${device.height}"
                            data-pixel-ratio="${device.pixelRatio}"
                            src="http://localhost:3000"
                            style="transform: scale(${Math.min(280/device.width, 580/device.height)});"
                        ></iframe>
                    </div>
                </div>
            `).join('')}
        </div>
    </div>

    <script>
        function updateAllFrames() {
            const url = document.getElementById('testUrl').value;
            const iframes = document.querySelectorAll('.device-iframe');
            iframes.forEach(iframe => {
                iframe.src = url;
            });
        }

        function takeScreenshots() {
            alert('Screenshots kan tas med browser dev tools eller via device-testing.js scriptet');
        }

        // Auto-refresh iframes when localhost updates
        if (window.location.hostname === 'localhost') {
            setInterval(() => {
                const iframes = document.querySelectorAll('.device-iframe');
                iframes.forEach(iframe => {
                    try {
                        iframe.contentWindow.location.reload();
                    } catch (e) {
                        // Cross-origin restrictions
                    }
                });
            }, 30000); // Refresh every 30 seconds during development
        }
    </script>
</body>
</html>`;

    fs.writeFileSync(path.join(this.testResultsDir, 'responsive-testing.html'), responsiveHTML);
    log.success('Responsiv test-sida skapad');
  }

  // Skapa mobil checklista
  createMobileChecklistHTML() {
    const checklistHTML = `<!DOCTYPE html>
<html lang="sv">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>BokaRent Mobile Testing Checklist</title>
    <style>
        body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0; 
            padding: 20px;
            background: #f8f9fa;
            line-height: 1.6;
        }
        .container { max-width: 800px; margin: 0 auto; }
        .section {
            background: white;
            border-radius: 8px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .checklist-item {
            display: flex;
            align-items: center;
            padding: 10px 0;
            border-bottom: 1px solid #eee;
        }
        .checklist-item:last-child { border-bottom: none; }
        .checklist-item input[type="checkbox"] {
            margin-right: 15px;
            transform: scale(1.2);
        }
        .priority-high { border-left: 4px solid #ff4444; }
        .priority-medium { border-left: 4px solid #ffaa00; }
        .priority-low { border-left: 4px solid #00aa44; }
        .progress-bar {
            width: 100%;
            height: 20px;
            background: #eee;
            border-radius: 10px;
            overflow: hidden;
            margin: 10px 0;
        }
        .progress-fill {
            height: 100%;
            background: linear-gradient(90deg, #00aa44, #00cc55);
            width: 0%;
            transition: width 0.3s ease;
        }
        .device-selector {
            margin: 20px 0;
            text-align: center;
        }
        .device-btn {
            padding: 10px 20px;
            margin: 5px;
            border: 2px solid #ddd;
            background: white;
            border-radius: 20px;
            cursor: pointer;
            transition: all 0.3s ease;
        }
        .device-btn.active {
            background: #007cba;
            color: white;
            border-color: #007cba;
        }
        .notes-section {
            margin-top: 20px;
        }
        .notes-section textarea {
            width: 100%;
            height: 100px;
            padding: 10px;
            border: 1px solid #ddd;
            border-radius: 4px;
            resize: vertical;
        }
        h1 { text-align: center; color: #333; }
        h2 { color: #555; margin-bottom: 15px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>📱 BokaRent Mobile Testing Checklist</h1>
        
        <div class="section">
            <div class="device-selector">
                <h3>Välj testenhet:</h3>
                ${TEST_DEVICES.PHONES.map(device => `
                    <button class="device-btn" onclick="selectDevice('${device.name}')">${device.name}</button>
                `).join('')}
                ${TEST_DEVICES.TABLETS.map(device => `
                    <button class="device-btn" onclick="selectDevice('${device.name}')">${device.name}</button>
                `).join('')}
            </div>
            
            <div>
                <strong>Vald enhet:</strong> <span id="selectedDevice">Ingen vald</span>
            </div>
            
            <div style="margin-top: 15px;">
                <strong>Total progress:</strong>
                <div class="progress-bar">
                    <div class="progress-fill" id="progressFill"></div>
                </div>
                <span id="progressText">0% slutfört</span>
            </div>
        </div>

        ${Object.entries(TEST_SCENARIOS).map(([key, scenario]) => `
            <div class="section priority-high">
                <h2>${scenario.name}</h2>
                ${scenario.tests.map((test, index) => `
                    <div class="checklist-item">
                        <input type="checkbox" id="${key}_${index}" onchange="updateProgress()">
                        <label for="${key}_${index}">${test}</label>
                    </div>
                `).join('')}
                
                <div class="notes-section">
                    <label for="${key}_notes"><strong>Anteckningar:</strong></label>
                    <textarea id="${key}_notes" placeholder="Anteckna observationer, problem eller förbättringsförslag..."></textarea>
                </div>
            </div>
        `).join('')}

        <div class="section">
            <h2>📋 Test Sammanfattning</h2>
            <button onclick="generateReport()" style="background: #28a745; color: white; padding: 15px 30px; border: none; border-radius: 5px; cursor: pointer; font-size: 16px;">
                📄 Generera testrapport
            </button>
            
            <div id="reportOutput" style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 4px; display: none;">
                <h3>Testrapport</h3>
                <pre id="reportContent"></pre>
            </div>
        </div>
    </div>

    <script>
        let selectedDevice = '';
        
        function selectDevice(deviceName) {
            selectedDevice = deviceName;
            document.getElementById('selectedDevice').textContent = deviceName;
            
            // Update button states
            document.querySelectorAll('.device-btn').forEach(btn => {
                btn.classList.remove('active');
            });
            event.target.classList.add('active');
            
            // Load saved state for this device
            loadDeviceState(deviceName);
        }
        
        function updateProgress() {
            const checkboxes = document.querySelectorAll('input[type="checkbox"]');
            const checked = document.querySelectorAll('input[type="checkbox"]:checked').length;
            const total = checkboxes.length;
            const percentage = Math.round((checked / total) * 100);
            
            document.getElementById('progressFill').style.width = percentage + '%';
            document.getElementById('progressText').textContent = percentage + '% slutfört (' + checked + '/' + total + ')';
            
            // Save state for current device
            if (selectedDevice) {
                saveDeviceState(selectedDevice);
            }
        }
        
        function saveDeviceState(deviceName) {
            const state = {
                checkboxes: {},
                notes: {}
            };
            
            document.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                state.checkboxes[cb.id] = cb.checked;
            });
            
            document.querySelectorAll('textarea').forEach(ta => {
                state.notes[ta.id] = ta.value;
            });
            
            localStorage.setItem('mobileTest_' + deviceName, JSON.stringify(state));
        }
        
        function loadDeviceState(deviceName) {
            const state = localStorage.getItem('mobileTest_' + deviceName);
            if (state) {
                const parsed = JSON.parse(state);
                
                Object.entries(parsed.checkboxes).forEach(([id, checked]) => {
                    const checkbox = document.getElementById(id);
                    if (checkbox) checkbox.checked = checked;
                });
                
                Object.entries(parsed.notes).forEach(([id, value]) => {
                    const textarea = document.getElementById(id);
                    if (textarea) textarea.value = value;
                });
                
                updateProgress();
            }
        }
        
        function generateReport() {
            if (!selectedDevice) {
                alert('Välj en testenhet först!');
                return;
            }
            
            const report = {
                device: selectedDevice,
                timestamp: new Date().toISOString(),
                results: {}
            };
            
            ${Object.keys(TEST_SCENARIOS).map(key => `
                report.results['${key}'] = {
                    name: '${TEST_SCENARIOS[key].name}',
                    tests: [],
                    notes: document.getElementById('${key}_notes').value
                };
                
                ${TEST_SCENARIOS[key].tests.map((test, index) => `
                    report.results['${key}'].tests.push({
                        test: '${test}',
                        passed: document.getElementById('${key}_${index}').checked
                    });
                `).join('')}
            `).join('')}
            
            document.getElementById('reportContent').textContent = JSON.stringify(report, null, 2);
            document.getElementById('reportOutput').style.display = 'block';
            
            // Spara rapport
            const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = \`mobile-test-\${selectedDevice.replace(/\\s+/g, '_')}-\${new Date().toISOString().split('T')[0]}.json\`;
            a.click();
            URL.revokeObjectURL(url);
        }
        
        // Initialize
        updateProgress();
        
        // Auto-save every 30 seconds
        setInterval(() => {
            if (selectedDevice) {
                saveDeviceState(selectedDevice);
            }
        }, 30000);
    </script>
</body>
</html>`;

    fs.writeFileSync(path.join(this.testResultsDir, 'mobile-checklist.html'), checklistHTML);
    log.success('Mobil test-checklista skapad');
  }

  // Installera verktyg för mobil testning
  installMobileTools() {
    log.header('INSTALLERAR MOBIL TEST-VERKTYG');

    const tools = [
      {
        name: 'Puppeteer',
        check: 'npm list puppeteer',
        install: 'npm install puppeteer'
      },
      {
        name: 'Lighthouse',
        check: 'lighthouse --version',
        install: 'npm install -g lighthouse'
      },
      {
        name: 'Chrome DevTools',
        check: 'chrome --version',
        info: 'Använd Chrome DevTools Device Mode för manuell testning'
      }
    ];

    tools.forEach(tool => {
      try {
        if (tool.check) {
          execSync(tool.check, { stdio: 'pipe' });
          log.success(`${tool.name} är tillgängligt`);
        }
      } catch {
        if (tool.install) {
          log.warning(`${tool.name} inte installerat`);
          log.info(`Installera med: ${tool.install}`);
        } else if (tool.info) {
          log.info(`${tool.name}: ${tool.info}`);
        }
      }
    });
  }

  // Skapa package.json script
  updatePackageJsonScripts() {
    const packageJsonPath = path.join(process.cwd(), 'package.json');
    
    if (fs.existsSync(packageJsonPath)) {
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
      
      const newScripts = {
        'test:mobile': 'node mobile-test-results/device-testing.js',
        'test:mobile-checklist': 'start mobile-test-results/mobile-checklist.html',
        'test:responsive': 'start mobile-test-results/responsive-testing.html'
      };

      packageJson.scripts = { ...packageJson.scripts, ...newScripts };
      
      fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2));
      log.success('Package.json uppdaterat med mobil test-scripts');
    }
  }

  // Huvudfunktion
  run() {
    console.log(`${colors.cyan}${colors.bright}
╔════════════════════════════════════════════════╗
║           📱 MOBILE TESTING SETUP               ║
║                                                ║
║  Verktyg och guider för mobil testning         ║
╚════════════════════════════════════════════════╝${colors.reset}\n`);

    this.setupTestEnvironment();
    this.installMobileTools();
    this.updatePackageJsonScripts();

    log.success('\n🎉 Mobil testning setup komplett!');
    log.info('\nTillgängliga verktyg:');
    log.info('📄 Responsive testing: mobile-test-results/responsive-testing.html');
    log.info('✅ Test checklist: mobile-test-results/mobile-checklist.html');
    log.info('🤖 Automated testing: npm run test:mobile');
    log.info('\n💡 Nästa steg:');
    log.info('1. Öppna responsive-testing.html i din browser');
    log.info('2. Testa appen på olika enheter manuellt');
    log.info('3. Använd checklistan för systematisk testning');
    log.info('4. Kör automatiska tester med Puppeteer');
  }
}

// Kör mobile testing setup om script körs direkt
if (require.main === module) {
  const mobileTester = new MobileTestingManager();
  mobileTester.run();
}

module.exports = MobileTestingManager; 