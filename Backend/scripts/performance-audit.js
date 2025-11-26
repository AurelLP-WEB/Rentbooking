#!/usr/bin/env node
// 🚀 PERFORMANCE AUDIT SCRIPT
// Analyserar och optimerar appens prestanda för produktion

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
  header: (msg) => console.log(`${colors.cyan}${colors.bright}\n🚀 ${msg}${colors.reset}`)
};

// Performance gränser
const PERFORMANCE_LIMITS = {
  BUNDLE_SIZE_MB: 2,
  COMPONENT_COUNT_WARNING: 100,
  DEPENDENCY_COUNT_WARNING: 200,
  BUILD_TIME_WARNING_SEC: 120,
  LIGHTHOUSE_MIN_SCORE: 90
};

class PerformanceAuditor {
  constructor() {
    this.results = {
      bundleSize: null,
      dependencies: null,
      components: null,
      buildTime: null,
      lighthouse: null,
      recommendations: []
    };
  }

  // Analysera bundle-storlek
  async analyzeBundleSize() {
    log.header('BUNDLE SIZE ANALYS');

    try {
      // Kör build för att generera bundle
      log.info('Bygger produktion bundle...');
      const startTime = Date.now();
      
      try {
        execSync('npm run build', { stdio: 'pipe' });
      } catch (error) {
        log.error('Build misslyckades! Åtgärda build-fel först.');
        return false;
      }

      const buildTime = (Date.now() - startTime) / 1000;
      this.results.buildTime = buildTime;

      if (buildTime > PERFORMANCE_LIMITS.BUILD_TIME_WARNING_SEC) {
        log.warning(`Build-tid är långsam: ${buildTime}s (rekommenderat: <${PERFORMANCE_LIMITS.BUILD_TIME_WARNING_SEC}s)`);
        this.results.recommendations.push('Optimera build-process med webpack caching och parallellisering');
      } else {
        log.success(`Build-tid: ${buildTime}s`);
      }

      // Analysera build-mapp
      const buildDir = path.join(process.cwd(), 'build');
      if (!fs.existsSync(buildDir)) {
        log.error('Build-mapp finns inte');
        return false;
      }

      // Beräkna total storlek
      const totalSize = this.calculateDirectorySize(buildDir);
      const totalSizeMB = totalSize / (1024 * 1024);
      this.results.bundleSize = totalSizeMB;

      log.info(`Total bundle-storlek: ${totalSizeMB.toFixed(2)} MB`);

      if (totalSizeMB > PERFORMANCE_LIMITS.BUNDLE_SIZE_MB) {
        log.error(`Bundle för stor! ${totalSizeMB.toFixed(2)} MB > ${PERFORMANCE_LIMITS.BUNDLE_SIZE_MB} MB`);
        this.results.recommendations.push('Optimera bundle-storlek med code splitting och tree shaking');
        return false;
      } else {
        log.success(`Bundle-storlek OK: ${totalSizeMB.toFixed(2)} MB`);
      }

      // Analysera enskilda filer
      this.analyzeIndividualFiles(buildDir);
      
      return true;

    } catch (error) {
      log.error(`Bundle-analys misslyckades: ${error.message}`);
      return false;
    }
  }

  // Analysera dependencies
  analyzeDependencies() {
    log.header('DEPENDENCY ANALYS');

    try {
      const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
      const deps = Object.keys(packageJson.dependencies || {});
      const devDeps = Object.keys(packageJson.devDependencies || {});
      
      this.results.dependencies = {
        production: deps.length,
        development: devDeps.length,
        total: deps.length + devDeps.length
      };

      log.info(`Produktions-dependencies: ${deps.length}`);
      log.info(`Utvecklings-dependencies: ${devDeps.length}`);
      log.info(`Totalt: ${deps.length + devDeps.length}`);

      if (deps.length > PERFORMANCE_LIMITS.DEPENDENCY_COUNT_WARNING) {
        log.warning(`Många dependencies: ${deps.length}`);
        this.results.recommendations.push('Granska och ta bort oanvända dependencies');
      }

      // Kontrollera stora dependencies
      const largeDependencies = [
        'lodash', 'moment', 'jquery', 'bootstrap'
      ];

      const foundLarge = deps.filter(dep => largeDependencies.includes(dep));
      if (foundLarge.length > 0) {
        log.warning(`Stora dependencies hittade: ${foundLarge.join(', ')}`);
        this.results.recommendations.push('Ersätt stora dependencies med lättare alternativ');
      }

      // Kontrollera säkerhetsrisker
      try {
        log.info('Kör säkerhetsaudit...');
        const auditResult = execSync('npm audit --json', { encoding: 'utf8' });
        const audit = JSON.parse(auditResult);
        
        if (audit.metadata.vulnerabilities.total > 0) {
          log.warning(`${audit.metadata.vulnerabilities.total} säkerhetsrisker hittade`);
          this.results.recommendations.push('Åtgärda säkerhetsrisker med npm audit fix');
        } else {
          log.success('Inga säkerhetsrisker hittade');
        }
      } catch (error) {
        log.warning('Kunde inte köra säkerhetsaudit');
      }

      return true;

    } catch (error) {
      log.error(`Dependency-analys misslyckades: ${error.message}`);
      return false;
    }
  }

  // Analysera komponenter
  analyzeComponents() {
    log.header('KOMPONENT ANALYS');

    try {
      const componentsDir = path.join(process.cwd(), 'src', 'components');
      const componentFiles = this.findFiles(componentsDir, ['.jsx', '.js']);
      
      this.results.components = {
        count: componentFiles.length,
        large: [],
        complex: []
      };

      log.info(`Totalt antal komponenter: ${componentFiles.length}`);

      if (componentFiles.length > PERFORMANCE_LIMITS.COMPONENT_COUNT_WARNING) {
        log.warning(`Många komponenter: ${componentFiles.length}`);
        this.results.recommendations.push('Överväg komponent-konsolidering och code splitting');
      }

      // Analysera stora komponenter
      componentFiles.forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        const lines = content.split('\n').length;
        const size = fs.statSync(file).size;

        if (lines > 500 || size > 50000) {
          const fileName = path.basename(file);
          this.results.components.large.push({
            file: fileName,
            lines,
            size: Math.round(size / 1024)
          });
          log.warning(`Stor komponent: ${fileName} (${lines} rader, ${Math.round(size / 1024)} KB)`);
        }

        // Hitta potentiella prestandaproblem
        if (content.includes('useEffect(') && content.includes('[]') === false) {
          this.results.components.complex.push(path.basename(file));
        }
      });

      if (this.results.components.large.length > 0) {
        this.results.recommendations.push('Dela upp stora komponenter i mindre delar');
      }

      return true;

    } catch (error) {
      log.error(`Komponent-analys misslyckades: ${error.message}`);
      return false;
    }
  }

  // Generera optimeringsrekommendationer
  generateOptimizations() {
    log.header('OPTIMERINGSREKOMMENDATIONER');

    const optimizations = {
      critical: [],
      recommended: [],
      optional: []
    };

    // Kritiska optimeringar
    if (this.results.bundleSize && this.results.bundleSize > PERFORMANCE_LIMITS.BUNDLE_SIZE_MB) {
      optimizations.critical.push({
        issue: 'Bundle för stor',
        solution: 'Implementera code splitting och lazy loading',
        impact: 'Hög'
      });
    }

    if (this.results.buildTime && this.results.buildTime > PERFORMANCE_LIMITS.BUILD_TIME_WARNING_SEC) {
      optimizations.critical.push({
        issue: 'Långsam build-tid',
        solution: 'Optimera webpack-konfiguration',
        impact: 'Medium'
      });
    }

    // Rekommenderade optimeringar
    if (this.results.components && this.results.components.large.length > 0) {
      optimizations.recommended.push({
        issue: 'Stora komponenter',
        solution: 'Dela upp komponenter i mindre delar',
        impact: 'Medium'
      });
    }

    if (this.results.dependencies && this.results.dependencies.production > 150) {
      optimizations.recommended.push({
        issue: 'Många dependencies',
        solution: 'Granska och ta bort oanvända packages',
        impact: 'Medium'
      });
    }

    // Valfria optimeringar
    optimizations.optional.push({
      issue: 'Image optimization',
      solution: 'Implementera WebP-format och lazy loading för bilder',
      impact: 'Medium'
    });

    optimizations.optional.push({
      issue: 'Service Worker',
      solution: 'Implementera caching-strategi för offline-funktionalitet',
      impact: 'Low'
    });

    // Skriv ut rekommendationer
    this.printOptimizations(optimizations);
    
    return optimizations;
  }

  // Skapa optimeringsscript
  createOptimizationScripts() {
    log.header('SKAPAR OPTIMERINGSSCRIPT');

    // Bundle analyzer script
    const bundleAnalyzerScript = `#!/usr/bin/env node
// Bundle size analyzer
const { execSync } = require('child_process');

console.log('🔍 Analyzing bundle size...');

try {
  // Installera webpack-bundle-analyzer om det inte finns
  try {
    require('webpack-bundle-analyzer');
  } catch {
    console.log('Installing webpack-bundle-analyzer...');
    execSync('npm install --save-dev webpack-bundle-analyzer', { stdio: 'inherit' });
  }

  // Bygg och analysera
  execSync('npm run build', { stdio: 'inherit' });
  execSync('npx webpack-bundle-analyzer build/static/js/*.js', { stdio: 'inherit' });
  
} catch (error) {
  console.error('Bundle analysis failed:', error.message);
}`;

    // Performance monitoring script
    const performanceMonitorScript = `#!/usr/bin/env node
// Performance monitoring
const lighthouse = require('lighthouse');
const chromeLauncher = require('chrome-launcher');

async function runLighthouse() {
  console.log('🚀 Running Lighthouse audit...');
  
  const chrome = await chromeLauncher.launch({chromeFlags: ['--headless']});
  const options = {logLevel: 'info', output: 'html', onlyCategories: ['performance']};
  const runnerResult = await lighthouse('http://localhost:3000', options);

  console.log('Report is done for', runnerResult.lhr.finalUrl);
  console.log('Performance score was', runnerResult.lhr.categories.performance.score * 100);

  await chrome.kill();
}

runLighthouse().catch(console.error);`;

    // Spara scripts
    if (!fs.existsSync('scripts')) {
      fs.mkdirSync('scripts');
    }

    fs.writeFileSync('scripts/analyze-bundle.js', bundleAnalyzerScript);
    fs.writeFileSync('scripts/performance-monitor.js', performanceMonitorScript);

    log.success('Optimeringsscript skapade');
    log.info('Kör: npm run analyze:bundle');
    log.info('Kör: npm run monitor:performance');
  }

  // Hjälpfunktioner
  calculateDirectorySize(dirPath) {
    let totalSize = 0;
    
    const files = fs.readdirSync(dirPath);
    for (const file of files) {
      const filePath = path.join(dirPath, file);
      const stats = fs.statSync(filePath);
      
      if (stats.isDirectory()) {
        totalSize += this.calculateDirectorySize(filePath);
      } else {
        totalSize += stats.size;
      }
    }
    
    return totalSize;
  }

  analyzeIndividualFiles(buildDir) {
    const jsFiles = this.findFiles(buildDir, ['.js']);
    const cssFiles = this.findFiles(buildDir, ['.css']);

    let largestFile = null;
    let largestSize = 0;

    [...jsFiles, ...cssFiles].forEach(file => {
      const size = fs.statSync(file).size;
      if (size > largestSize) {
        largestSize = size;
        largestFile = path.basename(file);
      }
    });

    if (largestFile) {
      const sizeMB = largestSize / (1024 * 1024);
      log.info(`Största fil: ${largestFile} (${sizeMB.toFixed(2)} MB)`);
      
      if (sizeMB > 1) {
        log.warning('Stor enskild fil funnen - överväg code splitting');
        this.results.recommendations.push('Dela upp stora JavaScript-bundles');
      }
    }
  }

  findFiles(dir, extensions) {
    let files = [];
    
    if (!fs.existsSync(dir)) return files;
    
    const items = fs.readdirSync(dir);
    for (const item of items) {
      const fullPath = path.join(dir, item);
      const stats = fs.statSync(fullPath);
      
      if (stats.isDirectory()) {
        files = files.concat(this.findFiles(fullPath, extensions));
      } else {
        const ext = path.extname(item);
        if (extensions.includes(ext)) {
          files.push(fullPath);
        }
      }
    }
    
    return files;
  }

  printOptimizations(optimizations) {
    if (optimizations.critical.length > 0) {
      log.error('KRITISKA OPTIMERINGAR:');
      optimizations.critical.forEach(opt => {
        console.log(`  🚨 ${opt.issue}: ${opt.solution} (Impact: ${opt.impact})`);
      });
    }

    if (optimizations.recommended.length > 0) {
      log.warning('REKOMMENDERADE OPTIMERINGAR:');
      optimizations.recommended.forEach(opt => {
        console.log(`  ⚠️  ${opt.issue}: ${opt.solution} (Impact: ${opt.impact})`);
      });
    }

    if (optimizations.optional.length > 0) {
      log.info('VALFRIA OPTIMERINGAR:');
      optimizations.optional.forEach(opt => {
        console.log(`  💡 ${opt.issue}: ${opt.solution} (Impact: ${opt.impact})`);
      });
    }
  }

  // Generera rapport
  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      results: this.results,
      summary: {
        bundleSizeOK: this.results.bundleSize <= PERFORMANCE_LIMITS.BUNDLE_SIZE_MB,
        buildTimeOK: this.results.buildTime <= PERFORMANCE_LIMITS.BUILD_TIME_WARNING_SEC,
        componentCountOK: this.results.components?.count <= PERFORMANCE_LIMITS.COMPONENT_COUNT_WARNING,
        dependencyCountOK: this.results.dependencies?.production <= PERFORMANCE_LIMITS.DEPENDENCY_COUNT_WARNING
      },
      recommendations: this.results.recommendations
    };

    // Spara rapport
    fs.writeFileSync(
      'performance-audit-report.json',
      JSON.stringify(report, null, 2)
    );

    log.success('Performance-rapport sparad: performance-audit-report.json');
    
    return report;
  }

  // Huvudfunktion
  async run() {
    console.log(`${colors.cyan}${colors.bright}
╔════════════════════════════════════════════════╗
║            🚀 PERFORMANCE AUDIT                ║
║                                                ║
║  Analyserar och optimerar appens prestanda    ║
╚════════════════════════════════════════════════╝${colors.reset}\n`);

    const results = [];

    // Kör alla analyser
    results.push(await this.analyzeBundleSize());
    results.push(this.analyzeDependencies());
    results.push(this.analyzeComponents());

    // Generera optimeringar
    this.generateOptimizations();
    this.createOptimizationScripts();
    
    // Generera rapport
    const report = this.generateReport();

    // Sammanfattning
    log.header('SAMMANFATTNING');
    
    const passed = results.filter(Boolean).length;
    const total = results.length;
    
    if (passed === total) {
      log.success(`🎉 Alla kontroller godkända (${passed}/${total})`);
      log.success('Appen är redo för produktion ur prestandasynpunkt!');
    } else {
      log.warning(`⚠️  ${passed}/${total} kontroller godkända`);
      log.info('Följ rekommendationerna ovan för att förbättra prestanda');
    }

    return report;
  }
}

// Kör audit om script körs direkt
if (require.main === module) {
  const auditor = new PerformanceAuditor();
  auditor.run().catch(console.error);
}

module.exports = PerformanceAuditor; 