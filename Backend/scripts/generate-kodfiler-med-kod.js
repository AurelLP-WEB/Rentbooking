const fs = require('fs');
const path = require('path');

const OUTPUT_FILE = 'kodfiler-med-kod.txt';
const ROOT_DIR = path.resolve(__dirname);
const EXCLUDE_DIRS = ['node_modules', '.git', '.vscode', 'emulator-data', 'debug-logs', 'build'];
const EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx'];

function isCodeFile(file) {
  return EXTENSIONS.includes(path.extname(file));
}

function shouldExclude(dir) {
  return EXCLUDE_DIRS.some(ex => dir.includes(ex));
}

function getAllFiles(dir, fileList = []) {
  if (shouldExclude(dir)) return fileList;
  try {
    const files = fs.readdirSync(dir);
    files.forEach(file => {
      const filePath = path.join(dir, file);
      try {
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
          getAllFiles(filePath, fileList);
        } else if (isCodeFile(file)) {
          fileList.push(filePath);
        }
      } catch (err) {
        console.warn(`Hoppar över fil: ${filePath} (${err.message})`);
      }
    });
  } catch (err) {
    console.warn(`Hoppar över katalog: ${dir} (${err.message})`);
  }
  return fileList;
}

function getFileInfo(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n').length;
    const size = fs.statSync(filePath).size;
    return { 
      filePath, 
      lines, 
      size, 
      content: content,
      relativePath: path.relative(ROOT_DIR, filePath)
    };
  } catch (err) {
    console.warn(`Kunde inte läsa fil: ${filePath} (${err.message})`);
    return null;
  }
}

function formatFileSection(fileInfo) {
  const separator = '='.repeat(80);
  const header = `FIL: ${fileInfo.relativePath}`;
  const stats = `Rader: ${fileInfo.lines} | Storlek: ${fileInfo.size} bytes`;
  
  return [
    '',
    separator,
    header,
    stats,
    separator,
    '',
    fileInfo.content,
    '',
    separator,
    ''
  ].join('\n');
}

function main() {
  console.log('🔍 Söker efter kodfiler...');
  const allFiles = getAllFiles(ROOT_DIR, []);
  
  console.log('📖 Läser filinnehåll...');
  const infos = allFiles.map(getFileInfo).filter(info => info !== null);
  
  console.log('📝 Genererar komplett kodsammanställning...');
  
  // Sortera filerna för bättre struktur
  infos.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  
  const output = [
    '# KODFILER-SAMMANSTÄLLNING MED FULLSTÄNDIG KOD',
    '# Genererad: ' + new Date().toLocaleString('sv-SE'),
    '# Totalt antal filer: ' + infos.length,
    '# Exkluderade mappar: ' + EXCLUDE_DIRS.join(', '),
    '# Filtyper: ' + EXTENSIONS.join(', '),
    '',
    '## INNEHÅLLSFÖRTECKNING',
    '───────────────────────',
    '',
    ...infos.map((info, index) => 
      `${(index + 1).toString().padStart(3, ' ')}. ${info.relativePath} (${info.lines} rader, ${info.size} bytes)`
    ),
    '',
    '## FULLSTÄNDIG KODSAMMANSTÄLLNING',
    '────────────────────────────────',
    '',
    ...infos.map(formatFileSection)
  ].join('\n');
  
  console.log('💾 Sparar till fil...');
  fs.writeFileSync(OUTPUT_FILE, output, 'utf8');
  
  const totalLines = infos.reduce((sum, info) => sum + info.lines, 0);
  const totalSize = infos.reduce((sum, info) => sum + info.size, 0);
  
  console.log(`✅ Skapade ${OUTPUT_FILE}`);
  console.log(`📊 Statistik:`);
  console.log(`   - ${infos.length} kodfiler`);
  console.log(`   - ${totalLines.toLocaleString()} totala rader`);
  console.log(`   - ${(totalSize / 1024 / 1024).toFixed(2)} MB total storlek`);
  console.log(`   - ${(fs.statSync(OUTPUT_FILE).size / 1024 / 1024).toFixed(2)} MB output-fil`);
}

if (require.main === module) {
  main();
}

module.exports = { main }; 