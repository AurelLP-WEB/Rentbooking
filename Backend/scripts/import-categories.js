// import-categories.js
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Starta Firebase Admin SDK
initializeApp({
  credential: applicationDefault(),
});
const db = getFirestore();

// Din kategorilista
const categories = [
  "Hemstäd",
  "Kontorsstäd",
  "Flyttstäd",
  "Fönsterputs",
  "Mattvätt",
  "Byggstäd",
  "Trappstäd",
  "Storstädning",
  "Slutstäd",
  "Trädgård",
  "Bilvård",
  "Båtservice",
  "Sanering",
  "Desinfektion"
];

async function importCategories() {
  for (const name of categories) {
    const docRef = db.collection('kategorier').doc();
    await docRef.set({
      namn: name,
      skapad: new Date(),
      aktiv: true
    });
    console.log(`Importerade kategori: ${name}`);
  }
  console.log('Alla kategorier är importerade!');
  process.exit(0);
}

importCategories().catch(console.error);
