const fs = require('fs');
const path = require('path');

const OUTPUT_FILE = 'kodfiler-lista.txt';
const ROOT_DIR = path.resolve(__dirname);
const EXCLUDE_DIRS = ['node_modules', '.git', '.vscode', 'emulator-data', 'debug-logs'];
const EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx'];

function isCodeFile(file) {
  return EXTENSIONS.includes(path.extname(file));
}

function shouldExclude(dir) {
  return EXCLUDE_DIRS.some(ex => dir.includes(ex));
}

function getAllFiles(dir, fileList = []) {
  if (shouldExclude(dir)) return fileList;
  const files = fs.readdirSync(dir);
  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      getAllFiles(filePath, fileList);
    } else if (isCodeFile(file)) {
      fileList.push(filePath);
    }
  });
  return fileList;
}

function getFileInfo(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n').length;
  const size = fs.statSync(filePath).size;
  return { filePath, lines, size };
}

function main() {
  const allFiles = getAllFiles(ROOT_DIR, []);
  const infos = allFiles.map(getFileInfo);
  const output = [
    'Kodfiler-lista (genererad ' + new Date().toLocaleString() + ')',
    '------------------------------------------------------------',
    '',
    ...infos.map(info => `${path.relative(ROOT_DIR, info.filePath)} | ${info.lines} rader | ${info.size} bytes`)
  ].join('\n');
  fs.writeFileSync(OUTPUT_FILE, output, 'utf8');
  console.log(`✅ Skapade ${OUTPUT_FILE} med ${infos.length} kodfiler.`);
}

main(); 