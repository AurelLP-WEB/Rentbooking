#!/usr/bin/env node

// test-e2e.js
// 🧪 KOMMANDORADS E2E TEST - BokaRent
// Kör end-to-end tester från kommandoraden

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🧪 BokaRent E2E Test Suite');
console.log('=' .repeat(50));

/**
 * Pre-launch test checklist
 */
const testChecklist = [
  {
    name: 'Environment Check',
    test: checkEnvironment
  },
  {
    name: 'Build Verification',
    test: verifyBuild
  },
  {
    name: 'Firebase Configuration',
    test: checkFirebaseConfig
  },
  {
    name: 'Dependencies Check',
    test: checkDependencies
  },
  {
    name: 'Code Quality',
    test: runLinting
  },
  {
    name: 'Unit Tests',
    test: runUnitTests
  },
  {
    name: 'Performance Audit',
    test: runPerformanceAudit
  }
];

/**
 * Huvudtest-funktion
 */
async function runE2ETests() {
  console.log('\n🚀 Starting pre-launch validation...\n');
  
  const results = [];
  let totalScore = 0;

  for (const { name, test } of testChecklist) {
    console.log(`\n📋 Running: ${name}`);
    console.log('-'.repeat(30));
    
    try {
      const result = await test();
      results.push({ name, status: 'PASS', details: result.message, score: result.score || 10 });
      totalScore += result.score || 10;
      console.log(`✅ ${name}: PASS - ${result.message}`);
    } catch (error) {
      results.push({ name, status: 'FAIL', details: error.message, score: 0 });
      console.log(`❌ ${name}: FAIL - ${error.message}`);
    }
  }

  // Generera rapport
  generateReport(results, totalScore);
}

/**
 * Test 1: Miljökontroll
 */
function checkEnvironment() {
  const nodeVersion = process.version;
  const npmVersion = execSync('npm --version', { encoding: 'utf8' }).trim();
  
  const majorVersion = parseInt(nodeVersion.substring(1));
  if (majorVersion < 16) {
    throw new Error(`Node.js ${nodeVersion} is too old. Requires >= 16.x`);
  }

  return {
    message: `Node.js ${nodeVersion}, npm ${npmVersion}`,
    score: 10
  };
}

/**
 * Test 2: Build-verifiering
 */
function verifyBuild() {
  console.log('   Building production version...');
  
  try {
    execSync('npm run build', { stdio: 'pipe' });
    
    // Kontrollera att build-mappen skapades
    const buildPath = path.join(__dirname, 'build');
    if (!fs.existsSync(buildPath)) {
      throw new Error('Build directory not created');
    }

    // Kontrollera build-storlek
    const buildSize = getBuildSize(buildPath);
    if (buildSize > 10 * 1024 * 1024) { // 10MB
      return {
        message: `Build created (${formatBytes(buildSize)}) - WARNING: Large bundle size`,
        score: 7
      };
    }

    return {
      message: `Build created successfully (${formatBytes(buildSize)})`,
      score: 10
    };
  } catch (error) {
    throw new Error(`Build failed: ${error.message}`);
  }
}

/**
 * Test 3: Firebase-konfiguration
 */
function checkFirebaseConfig() {
  const requiredFiles = [
    'firebase.json',
    'firestore.rules',
    '.firebaserc'
  ];

  const missingFiles = requiredFiles.filter(file => !fs.existsSync(file));
  if (missingFiles.length > 0) {
    throw new Error(`Missing Firebase config files: ${missingFiles.join(', ')}`);
  }

  // Kontrollera Firebase-konfiguration i package.json
  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const hasFirebaseScripts = packageJson.scripts && packageJson.scripts['deploy:frontend'];
  
  if (!hasFirebaseScripts) {
    return {
      message: 'Firebase config found - missing deploy scripts',
      score: 7
    };
  }

  return {
    message: 'Firebase configuration complete',
    score: 10
  };
}

/**
 * Test 4: Beroendekontroll
 */
function checkDependencies() {
  console.log('   Checking for security vulnerabilities...');
  
  try {
    // Kör audit
    const auditResult = execSync('npm audit --audit-level=high', { encoding: 'utf8', stdio: 'pipe' });
    
    if (auditResult.includes('found 0 vulnerabilities')) {
      return {
        message: 'No security vulnerabilities found',
        score: 10
      };
    } else {
      return {
        message: 'Some vulnerabilities found - check npm audit',
        score: 6
      };
    }
  } catch (error) {
    // npm audit kan returnera exit code 1 även för mindre sårbarheter
    if (error.stdout && !error.stdout.includes('critical') && !error.stdout.includes('high')) {
      return {
        message: 'Only low/moderate vulnerabilities found',
        score: 8
      };
    }
    throw new Error('Critical security vulnerabilities found');
  }
}

/**
 * Test 5: Kod-kvalitet
 */
function runLinting() {
  console.log('   Running ESLint...');
  
  try {
    execSync('npm run lint:check', { stdio: 'pipe' });
    return {
      message: 'Code quality checks passed',
      score: 10
    };
  } catch (error) {
    // Kontrollera om det bara är varningar
    if (error.stdout && !error.stdout.includes('error') && error.stdout.includes('warning')) {
      return {
        message: 'Code quality passed with warnings',
        score: 8
      };
    }
    throw new Error('Code quality issues found - run npm run lint');
  }
}

/**
 * Test 6: Enhetstester
 */
function runUnitTests() {
  console.log('   Running unit tests...');
  
  try {
    execSync('npm test -- --coverage --watchAll=false', { stdio: 'pipe' });
    return {
      message: 'Unit tests passed',
      score: 10
    };
  } catch (error) {
    throw new Error('Unit tests failed');
  }
}

/**
 * Test 7: Performance-audit
 */
function runPerformanceAudit() {
  // Enkel performance-kontroll
  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const dependencies = Object.keys(packageJson.dependencies || {});
  
  // Kontrollera för kända performance-problematiska beroenden
  const heavyDeps = dependencies.filter(dep => 
    ['moment', 'lodash', 'jquery'].includes(dep)
  );

  if (heavyDeps.length > 0) {
    return {
      message: `Performance warnings: heavy dependencies found (${heavyDeps.join(', ')})`,
      score: 7
    };
  }

  return {
    message: 'Performance baseline checks passed',
    score: 10
  };
}

/**
 * Generera testrapport
 */
function generateReport(results, totalScore) {
  const maxScore = testChecklist.length * 10;
  const percentage = Math.round((totalScore / maxScore) * 100);
  
  console.log('\n' + '='.repeat(50));
  console.log('📊 TEST REPORT');
  console.log('='.repeat(50));
  
  results.forEach(result => {
    const emoji = result.status === 'PASS' ? '✅' : '❌';
    console.log(`${emoji} ${result.name}: ${result.details}`);
  });
  
  console.log('\n' + '-'.repeat(50));
  console.log(`📈 TOTAL SCORE: ${totalScore}/${maxScore} (${percentage}%)`);
  
  // Lanserings-rekommendation
  if (percentage >= 95) {
    console.log('\n🚀 REDO FÖR LANSERING!');
    console.log('   Alla tester godkända. Appen är redo för produktion.');
  } else if (percentage >= 80) {
    console.log('\n⚠️  NÄSTAN REDO FÖR LANSERING');
    console.log('   Några mindre problem behöver åtgärdas innan lansering.');
  } else {
    console.log('\n🚨 EJ REDO FÖR LANSERING');
    console.log('   Kritiska problem måste åtgärdas innan appen kan lanseras.');
    process.exit(1);
  }

  // Spara rapport
  const reportPath = `e2e-test-report-${new Date().toISOString().slice(0, 10)}.json`;
  fs.writeFileSync(reportPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    score: { total: totalScore, max: maxScore, percentage },
    results
  }, null, 2));
  
  console.log(`\n💾 Report saved: ${reportPath}`);
}

/**
 * Hjälpfunktioner
 */
function getBuildSize(dirPath) {
  let totalSize = 0;
  
  function calculateSize(currentPath) {
    const stats = fs.statSync(currentPath);
    if (stats.isDirectory()) {
      fs.readdirSync(currentPath).forEach(file => {
        calculateSize(path.join(currentPath, file));
      });
    } else {
      totalSize += stats.size;
    }
  }
  
  calculateSize(dirPath);
  return totalSize;
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Kör tester om scriptet körs direkt
if (require.main === module) {
  runE2ETests().catch(error => {
    console.error('\n❌ Test suite failed:', error.message);
    process.exit(1);
  });
}

module.exports = { runE2ETests }; 