# Scripts

Denna mapp innehåller engångsskript och utvecklingsverktyg som inte ska
inkluderas i produktionsbygget.

## Filer

- `import-categories.js` - Engångsskript för att importera kategorier till
  Firestore
  - Använder Firebase Admin SDK
  - Kör endast vid behov för initial datainläsning
  - Körs med: `node scripts/import-categories.js`

## Säkerhet

Dessa scripts ligger utanför `src/`-mappen för att säkerställa att de inte
inkluderas i React-byggprocessen eller körs av misstag i webbläsaren.
