#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// Skapa export-mapp för emulator-data om den inte finns
const exportDir = path.join(__dirname, 'emulator-data');
if (!fs.existsSync(exportDir)) {
  fs.mkdirSync(exportDir, { recursive: true });
  console.log('📁 Created emulator-data directory');
}

// Kontrollera om det finns befintlig data att importera
const hasExistingData = fs.existsSync(path.join(exportDir, 'firebase-export-metadata.json'));

console.log('🔥 Starting Firebase Emulators...');

if (hasExistingData) {
  console.log('📥 Found existing emulator data, importing...');
}

// Bygger kommandot för att starta emulatorerna
const emulatorArgs = [
  'emulators:start',
  '--export-on-exit=' + exportDir
];

// Importera befintlig data om den finns
if (hasExistingData) {
  emulatorArgs.push('--import=' + exportDir);
}

// Starta emulatorerna
const emulatorProcess = spawn('firebase', emulatorArgs, {
  stdio: 'inherit',
  shell: true
});

// Hantera process events
emulatorProcess.on('error', (error) => {
  console.error('❌ Error starting emulators:', error.message);
  process.exit(1);
});

emulatorProcess.on('close', (code) => {
  if (code === 0) {
    console.log('✅ Emulators stopped successfully');
    console.log('💾 Data exported to:', exportDir);
  } else {
    console.error(`❌ Emulators stopped with code ${code}`);
  }
  process.exit(code);
});

// Hantera process signals för graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Stopping emulators...');
  emulatorProcess.kill('SIGINT');
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Stopping emulators...');
  emulatorProcess.kill('SIGTERM');
}); 