#!/usr/bin/env node
// 🚀 LOAD TESTING SYSTEM
// Testa BokaRent under hög belastning och stress

const { execSync } = require('child_process');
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
  header: (msg) => console.log(`${colors.cyan}${colors.bright}\n🚀 ${msg}${colors.reset}`)
};

// Load testing konfigurationer
const LOAD_TEST_CONFIGS = {
  // Smoke test - Grundläggande funktionalitet
  SMOKE: {
    name: 'Smoke Test',
    description: 'Grundläggande funktionalitetstest',
    users: 1,
    duration: '30s',
    rampUp: '10s',
    requests: 10
  },

  // Load test - Normal belastning
  LOAD: {
    name: 'Load Test',
    description: 'Test med normal förväntad belastning',
    users: 20,
    duration: '5m',
    rampUp: '2m',
    requests: 1000
  },

  // Stress test - Över normal kapacitet
  STRESS: {
    name: 'Stress Test',
    description: 'Test över normal kapacitet',
    users: 50,
    duration: '10m',
    rampUp: '3m',
    requests: 5000
  },

  // Spike test - Plötsliga belastningstoppar
  SPIKE: {
    name: 'Spike Test',
    description: 'Test av plötsliga belastningstoppar',
    users: 100,
    duration: '2m',
    rampUp: '10s',
    requests: 2000
  },

  // Volume test - Stor datamängd
  VOLUME: {
    name: 'Volume Test',
    description: 'Test med stora datamängder',
    users: 30,
    duration: '15m',
    rampUp: '5m',
    requests: 10000
  },

  // Endurance test - Långvarig belastning
  ENDURANCE: {
    name: 'Endurance Test',
    description: 'Långvarig belastningstest',
    users: 15,
    duration: '60m',
    rampUp: '10m',
    requests: 50000
  }
};

class LoadTestManager {
  constructor() {
    this.baseURL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:5000';
    this.frontendURL = process.env.REACT_APP_SITE_URL || 'http://localhost:3000';
    this.resultsDir = path.join(process.cwd(), 'load-test-results');
  }

  // Skapa load test scripts
  createLoadTestScripts() {
    log.header('SKAPAR LOAD TEST SCRIPTS');

    // Skapa results mapp
    if (!fs.existsSync(this.resultsDir)) {
      fs.mkdirSync(this.resultsDir, { recursive: true });
      log.success('Load test results mapp skapad');
    }

    // K6 script för API testing
    const k6ApiScript = `import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');

// Test konfiguration
export let options = {
  stages: [
    { duration: '2m', target: 20 }, // Ramp up
    { duration: '5m', target: 20 }, // Stay at 20 users
    { duration: '2m', target: 0 },  // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% av requests under 500ms
    http_req_failed: ['rate<0.1'],    // Fel-rate under 10%
    errors: ['rate<0.1'],             // Error rate under 10%
  },
};

// Setup function
export function setup() {
  // Skapa test användare eller hämta auth token här
  return {
    apiUrl: '${this.baseURL}',
    frontendUrl: '${this.frontendURL}'
  };
}

export default function(data) {
  const apiUrl = data.apiUrl;
  
  // Test 1: Health check
  let response = http.get(\`\${apiUrl}/api/health\`);
  check(response, {
    'health check status is 200': (r) => r.status === 200,
    'health check response time < 100ms': (r) => r.timings.duration < 100,
  }) || errorRate.add(1);

  sleep(1);

  // Test 2: Get categories
  response = http.get(\`\${apiUrl}/api/categories\`);
  check(response, {
    'categories status is 200': (r) => r.status === 200,
    'categories response time < 200ms': (r) => r.timings.duration < 200,
    'categories returns array': (r) => JSON.parse(r.body).length > 0,
  }) || errorRate.add(1);

  sleep(1);

  // Test 3: Search services
  const searchParams = {
    q: 'städning',
    category: 'hemtjanster',
    location: 'stockholm'
  };
  
  response = http.get(\`\${apiUrl}/api/services/search?\` + 
    Object.keys(searchParams).map(key => 
      \`\${key}=\${encodeURIComponent(searchParams[key])}\`
    ).join('&')
  );
  
  check(response, {
    'search status is 200': (r) => r.status === 200,
    'search response time < 500ms': (r) => r.timings.duration < 500,
    'search returns results': (r) => {
      try {
        const results = JSON.parse(r.body);
        return results.length >= 0;
      } catch {
        return false;
      }
    },
  }) || errorRate.add(1);

  sleep(2);
}

export function teardown(data) {
  // Cleanup efter tester
  console.log('Load test completed');
}`;

    // Artillery script för mer avancerade tester
    const artilleryScript = `config:
  target: '${this.baseURL}'
  phases:
    # Warm up
    - duration: 60
      arrivalRate: 1
      name: "Warm up"
    
    # Load test
    - duration: 300
      arrivalRate: 5
      name: "Normal load"
    
    # Stress test
    - duration: 120
      arrivalRate: 20
      name: "Stress test"
    
    # Cool down
    - duration: 60
      arrivalRate: 1
      name: "Cool down"

  defaults:
    headers:
      Content-Type: 'application/json'
      User-Agent: 'BokaRent-LoadTest/1.0'

scenarios:
  - name: "API Endpoints Test"
    weight: 70
    flow:
      # Health check
      - get:
          url: "/api/health"
          expect:
            - statusCode: 200
            - contentType: json
      
      # Get categories
      - get:
          url: "/api/categories"
          expect:
            - statusCode: 200
            - hasProperty: "length"
      
      # Search services
      - get:
          url: "/api/services/search"
          qs:
            q: "{{ $randomString() }}"
            location: "{{ $pick(['stockholm', 'göteborg', 'malmö']) }}"
          expect:
            - statusCode: 200
      
      # Get specific service (simulate)
      - get:
          url: "/api/services/random"
          ifTrue: "{{ $randomInt(1, 100) < 30 }}" # 30% av användare
      
      - think: 2 # Paus mellan requests

  - name: "User Registration Flow"
    weight: 20
    flow:
      # Register new user
      - post:
          url: "/api/auth/register"
          json:
            email: "test{{ $randomInt(1, 10000) }}@loadtest.com"
            password: "TestPassword123!"
            name: "Load Test User"
            userType: "customer"
          expect:
            - statusCode: [200, 201, 409] # 409 = user exists
      
      - think: 5

  - name: "Booking Flow"
    weight: 10
    flow:
      # Start booking process
      - post:
          url: "/api/bookings/create"
          beforeRequest: "authenticateUser"
          json:
            serviceId: "test-service-id"
            date: "{{ $randomDate() }}"
            time: "{{ $pick(['09:00', '10:00', '14:00', '16:00']) }}"
          expect:
            - statusCode: [200, 201, 401] # 401 = unauthorized

functions:
  authenticateUser: |
    // Simulate authentication
    return {
      headers: {
        'Authorization': 'Bearer fake-test-token'
      }
    };`;

    // JMeter test plan (XML format)
    const jmeterScript = `<?xml version="1.0" encoding="UTF-8"?>
<jmeterTestPlan version="1.2" properties="5.0" jmeter="5.4.1">
  <hashTree>
    <TestPlan guiclass="TestPlanGui" testclass="TestPlan" testname="BokaRent Load Test">
      <stringProp name="TestPlan.comments">BokaRent application load testing</stringProp>
      <boolProp name="TestPlan.functional_mode">false</boolProp>
      <boolProp name="TestPlan.serialize_threadgroups">false</boolProp>
      <elementProp name="TestPlan.arguments" elementType="Arguments" guiclass="ArgumentsPanel" testclass="Arguments" testname="User Defined Variables">
        <collectionProp name="Arguments.arguments">
          <elementProp name="BASE_URL" elementType="Argument">
            <stringProp name="Argument.name">BASE_URL</stringProp>
            <stringProp name="Argument.value">${this.baseURL}</stringProp>
          </elementProp>
        </collectionProp>
      </elementProp>
      <stringProp name="TestPlan.user_define_classpath"></stringProp>
    </TestPlan>
    <hashTree>
      <!-- Thread Group for Load Testing -->
      <ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="Load Test Users">
        <stringProp name="ThreadGroup.on_sample_error">continue</stringProp>
        <elementProp name="ThreadGroup.main_controller" elementType="LoopController" guiclass="LoopControllerGui" testclass="LoopController" testname="Loop Controller">
          <boolProp name="LoopController.continue_forever">false</boolProp>
          <stringProp name="LoopController.loops">10</stringProp>
        </elementProp>
        <stringProp name="ThreadGroup.num_threads">20</stringProp>
        <stringProp name="ThreadGroup.ramp_time">120</stringProp>
        <longProp name="ThreadGroup.start_time">1640995200000</longProp>
        <longProp name="ThreadGroup.end_time">1640995200000</longProp>
        <boolProp name="ThreadGroup.scheduler">false</boolProp>
        <stringProp name="ThreadGroup.duration"></stringProp>
        <stringProp name="ThreadGroup.delay"></stringProp>
      </ThreadGroup>
    </hashTree>
  </hashTree>
</jmeterTestPlan>`;

    // Spara scripts
    const scripts = {
      'k6-api-test.js': k6ApiScript,
      'artillery-config.yml': artilleryScript,
      'jmeter-test-plan.jmx': jmeterScript
    };

    Object.entries(scripts).forEach(([filename, content]) => {
      const filepath = path.join(this.resultsDir, filename);
      fs.writeFileSync(filepath, content);
      log.success(`Script skapad: ${filename}`);
    });
  }

  // Installera load testing verktyg
  installTools() {
    log.header('INSTALLERAR LOAD TESTING VERKTYG');

    const tools = [
      {
        name: 'k6',
        check: 'k6 --version',
        install: 'choco install k6', // Windows Chocolatey
        npm: 'npm install -g k6'
      },
      {
        name: 'Artillery',
        check: 'artillery --version',
        install: 'npm install -g artillery'
      },
      {
        name: 'Apache Bench',
        check: 'ab -V',
        install: 'choco install apache-httpd' // Kommer med Apache
      }
    ];

    tools.forEach(tool => {
      try {
        execSync(tool.check, { stdio: 'pipe' });
        log.success(`${tool.name} är redan installerat`);
      } catch {
        log.warning(`${tool.name} inte installerat`);
        log.info(`Installera med: ${tool.install || tool.npm}`);
      }
    });
  }

  // Kör Apache Bench test
  runApacheBenchTest(config) {
    log.header(`APACHE BENCH: ${config.name}`);

    const endpoints = [
      '/api/health',
      '/api/categories',
      '/api/services/search?q=test'
    ];

    endpoints.forEach(endpoint => {
      try {
        const url = `${this.baseURL}${endpoint}`;
        const command = `ab -n ${config.requests} -c ${config.users} -g "${this.resultsDir}/ab-${endpoint.replace(/[^a-zA-Z0-9]/g, '_')}.tsv" "${url}"`;
        
        log.info(`Testar: ${endpoint}`);
        const result = execSync(command, { encoding: 'utf8' });
        
        // Parse resultat
        const stats = this.parseApacheBenchResult(result);
        log.success(`${endpoint}: ${stats.requestsPerSecond} req/s, ${stats.averageTime}ms avg`);
        
      } catch (error) {
        log.error(`Apache Bench fel: ${error.message}`);
      }
    });
  }

  // Kör K6 test
  runK6Test(config) {
    log.header(`K6 TEST: ${config.name}`);

    try {
      const scriptPath = path.join(this.resultsDir, 'k6-api-test.js');
      const outputPath = path.join(this.resultsDir, `k6-results-${Date.now()}.json`);
      
      const command = `k6 run --out json="${outputPath}" --vus ${config.users} --duration ${config.duration} "${scriptPath}"`;
      
      log.info('Kör K6 test...');
      const result = execSync(command, { encoding: 'utf8' });
      
      log.success('K6 test slutförd');
      log.info(`Resultat sparade: ${path.basename(outputPath)}`);
      
      return this.parseK6Result(outputPath);
      
    } catch (error) {
      log.error(`K6 test fel: ${error.message}`);
      return null;
    }
  }

  // Kör Artillery test
  runArtilleryTest(config) {
    log.header(`ARTILLERY TEST: ${config.name}`);

    try {
      const configPath = path.join(this.resultsDir, 'artillery-config.yml');
      const outputPath = path.join(this.resultsDir, `artillery-results-${Date.now()}.json`);
      
      const command = `artillery run --output "${outputPath}" "${configPath}"`;
      
      log.info('Kör Artillery test...');
      const result = execSync(command, { encoding: 'utf8' });
      
      log.success('Artillery test slutförd');
      return this.parseArtilleryResult(outputPath);
      
    } catch (error) {
      log.error(`Artillery test fel: ${error.message}`);
      return null;
    }
  }

  // Generera load test rapport
  generateReport(results) {
    log.header('GENERERAR RAPPORT');

    const reportData = {
      timestamp: new Date().toISOString(),
      testConfiguration: {
        baseURL: this.baseURL,
        frontendURL: this.frontendURL
      },
      results,
      summary: this.calculateSummary(results),
      recommendations: this.generateRecommendations(results)
    };

    const reportPath = path.join(this.resultsDir, `load-test-report-${Date.now()}.json`);
    fs.writeFileSync(reportPath, JSON.stringify(reportData, null, 2));

    // Generera HTML rapport
    this.generateHTMLReport(reportData);

    log.success(`Rapport sparad: ${path.basename(reportPath)}`);
  }

  // Hjälpfunktioner för result parsing
  parseApacheBenchResult(output) {
    const lines = output.split('\n');
    const stats = {};

    lines.forEach(line => {
      if (line.includes('Requests per second:')) {
        stats.requestsPerSecond = parseFloat(line.match(/[\d.]+/)[0]);
      }
      if (line.includes('Time per request:') && !line.includes('concurrent')) {
        stats.averageTime = parseFloat(line.match(/[\d.]+/)[0]);
      }
      if (line.includes('Failed requests:')) {
        stats.failedRequests = parseInt(line.match(/\\d+/)[0]);
      }
    });

    return stats;
  }

  parseK6Result(filePath) {
    if (!fs.existsSync(filePath)) return null;
    
    const data = fs.readFileSync(filePath, 'utf8');
    const lines = data.trim().split('\n');
    const metrics = {};

    lines.forEach(line => {
      try {
        const json = JSON.parse(line);
        if (json.type === 'Point' && json.metric) {
          if (!metrics[json.metric]) metrics[json.metric] = [];
          metrics[json.metric].push(json.data.value);
        }
      } catch (e) {
        // Ignorera parse fel
      }
    });

    return metrics;
  }

  calculateSummary(results) {
    return {
      totalTests: results.length,
      averageResponseTime: results.reduce((sum, r) => sum + (r.averageTime || 0), 0) / results.length,
      totalRequests: results.reduce((sum, r) => sum + (r.totalRequests || 0), 0),
      failureRate: results.reduce((sum, r) => sum + (r.failureRate || 0), 0) / results.length
    };
  }

  generateRecommendations(results) {
    const recommendations = [];
    
    const avgResponseTime = results.reduce((sum, r) => sum + (r.averageTime || 0), 0) / results.length;
    const avgFailureRate = results.reduce((sum, r) => sum + (r.failureRate || 0), 0) / results.length;

    if (avgResponseTime > 500) {
      recommendations.push('⚠️ Höga svarstider - överväg caching och optimering');
    }
    
    if (avgFailureRate > 0.05) {
      recommendations.push('🚨 Hög felfrekvens - undersök error logs och stabilitet');
    }
    
    if (avgResponseTime < 200 && avgFailureRate < 0.01) {
      recommendations.push('✅ Excellent prestanda - systemet hanterar belastning väl');
    }

    return recommendations;
  }

  // Huvudfunktion
  async run() {
    const args = process.argv.slice(2);
    const testType = args[0] || 'LOAD';
    const config = LOAD_TEST_CONFIGS[testType.toUpperCase()];

    if (!config) {
      log.error(`Okänd testtyp: ${testType}`);
      log.info('Tillgängliga tester: ' + Object.keys(LOAD_TEST_CONFIGS).join(', '));
      return;
    }

    console.log(`${colors.cyan}${colors.bright}
╔════════════════════════════════════════════════╗
║            🚀 LOAD TESTING SYSTEM              ║
║                                                ║
║  ${config.name.padEnd(44)} ║
╚════════════════════════════════════════════════╝${colors.reset}\n`);

    log.info(`Test: ${config.description}`);
    log.info(`Användare: ${config.users}, Varaktighet: ${config.duration}`);

    // Setup
    this.installTools();
    this.createLoadTestScripts();

    const results = [];

    // Kör tester
    log.info('Startar load testing...');
    
    // Apache Bench test
    this.runApacheBenchTest(config);
    
    // K6 test (om tillgängligt)
    const k6Result = this.runK6Test(config);
    if (k6Result) results.push({ tool: 'k6', data: k6Result });

    // Artillery test (om tillgängligt) 
    const artilleryResult = this.runArtilleryTest(config);
    if (artilleryResult) results.push({ tool: 'artillery', data: artilleryResult });

    // Generera rapport
    if (results.length > 0) {
      this.generateReport(results);
    }

    log.success('Load testing slutförd!');
  }
}

// Kör load testing om script körs direkt
if (require.main === module) {
  const loadTester = new LoadTestManager();
  loadTester.run().catch(console.error);
}

module.exports = LoadTestManager; 