// src/tests/run-e2e-tests.js
// 🧪 E2E TEST RUNNER - BokaRent

import E2ETestSuite from './e2e-test-suite.js';
import { info, warn, error, critical } from '../utils/logger';

/**
 * Test Runner för End-to-End tester
 * Kan köras manuellt i webbläsaren eller programmatiskt
 */
class E2ETestRunner {
  constructor() {
    this.testSuite = new E2ETestSuite();
    this.isInitialized = false;
  }

  /**
   * Initialisera test-miljön
   */
  async initialize() {
    if (this.isInitialized) return;

    try {
      info('E2ETestRunner', 'Initializing test environment');

      // Kontrollera att vi är i en testbar miljö
      if (process.env.NODE_ENV === 'production' && !window.location.hostname.includes('staging')) {
        throw new Error('E2E tests should not run in production environment');
      }

      // Vänta på att appen ska vara redo
      await this.waitForAppReady();

      this.isInitialized = true;
      info('E2ETestRunner', 'Test environment ready');

    } catch (error) {
      critical('E2ETestRunner', 'Failed to initialize test environment', { error });
      throw error;
    }
  }

  /**
   * Kör alla E2E tester
   */
  async runTests() {
    try {
      await this.initialize();
      
      info('E2ETestRunner', 'Starting E2E test execution');
      
      const report = await this.testSuite.runAllTests();
      
      info('E2ETestRunner', 'E2E tests completed', {
        successRate: report.summary.successRate,
        readinessScore: report.readinessScore
      });

      // Visa resultat i konsolen
      this.displayResults(report);
      
      return report;

    } catch (error) {
      critical('E2ETestRunner', 'E2E test execution failed', { error });
      throw error;
    }
  }

  /**
   * Kör endast kritiska tester (för snabb verifiering)
   */
  async runCriticalTests() {
    await this.initialize();
    
    info('E2ETestRunner', 'Running critical tests only');
    
    const criticalTests = [
      () => this.testSuite.testApplicationLoad(),
      () => this.testSuite.testUserLogin(),
      () => this.testSuite.testServiceBooking(),
      () => this.testSuite.testPerformanceBaseline()
    ];

    const results = [];
    
    for (const test of criticalTests) {
      try {
        await test();
        results.push('PASS');
      } catch (error) {
        results.push('FAIL');
        error('E2ETestRunner', 'Critical test failed', { error });
      }
    }

    const successRate = (results.filter(r => r === 'PASS').length / results.length) * 100;
    
    info('E2ETestRunner', `Critical tests completed: ${successRate}% success rate`);
    
    return {
      success: successRate === 100,
      successRate,
      results
    };
  }

  /**
   * Vänta på att appen ska vara redo för testning
   */
  async waitForAppReady(timeout = 10000) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      const checkReady = () => {
        // Kontrollera att grundläggande komponenter är laddade
        if (document.getElementById('root') && 
            window.React && 
            window.firebase &&
            document.readyState === 'complete') {
          resolve();
          return;
        }

        // Timeout-kontroll
        if (Date.now() - startTime > timeout) {
          reject(new Error('App failed to become ready within timeout'));
          return;
        }

        // Försök igen
        setTimeout(checkReady, 100);
      };

      checkReady();
    });
  }

  /**
   * Visa testresultat i konsolen med formatering
   */
  displayResults(report) {
    console.group('🧪 E2E Test Results');
    
    // Visa sammanfattning
    console.group('📊 Summary');
    console.log(`Duration: ${report.summary.duration}`);
    console.log(`Total Tests: ${report.summary.totalTests}`);
    console.log(`✅ Passed: ${report.summary.passed}`);
    console.log(`⚠️ Warnings: ${report.summary.warnings}`);
    console.log(`❌ Failed: ${report.summary.failed}`);
    console.log(`Success Rate: ${report.summary.successRate}`);
    console.log(`🎯 Readiness Score: ${report.readinessScore}%`);
    console.groupEnd();

    // Visa detaljerade resultat
    console.group('📋 Test Details');
    report.details.forEach(test => {
      const emoji = test.status === 'PASS' ? '✅' : test.status === 'WARN' ? '⚠️' : '❌';
      console.log(`${emoji} ${test.testName}: ${test.details}`);
    });
    console.groupEnd();

    // Visa rekommendationer
    console.group('💡 Recommendations');
    report.recommendations.forEach(rec => console.log(`• ${rec}`));
    console.groupEnd();

    console.groupEnd();

    // Visa readiness-status med stor text
    const readinessMessage = report.readinessScore >= 95 
      ? '🚀 REDO FÖR LANSERING!' 
      : report.readinessScore >= 80 
      ? '⚠️ NÄSTAN REDO - FÖRBÄTTRINGAR BEHÖVS' 
      : '🚨 EJ REDO - KRITISKA FEL MÅSTE ÅTGÄRDAS';

    console.log(`\n%c${readinessMessage}`, 'font-size: 20px; font-weight: bold;');
  }

  /**
   * Exportera testrapport som fil
   */
  async exportReport(report) {
    try {
      const filename = `e2e-test-report-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      
      // Skapa download-länk
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      info('E2ETestRunner', `Test report exported: ${filename}`);
      
    } catch (error) {
      warn('E2ETestRunner', 'Failed to export test report', { error });
    }
  }
}

// Globalt tillgänglig för console-testning
if (typeof window !== 'undefined') {
  window.E2ETestRunner = E2ETestRunner;
  
  // Convenience-funktioner för manuell testning
  window.runE2ETests = async () => {
    const runner = new E2ETestRunner();
    return await runner.runTests();
  };

  window.runCriticalTests = async () => {
    const runner = new E2ETestRunner();
    return await runner.runCriticalTests();
  };
}

export default E2ETestRunner; 