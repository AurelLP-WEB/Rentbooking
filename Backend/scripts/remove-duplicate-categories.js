const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

initializeApp({ credential: applicationDefault() });
const db = getFirestore();

async function removeDuplicateCategories() {
  const snapshot = await db.collection('kategorier').get();
  const seen = new Map();
  const duplicates = [];

  snapshot.forEach(doc => {
    const data = doc.data();
    // Gör jämförelsen skiftlägesokänslig och trimmad
    const namn = (data.namn || '').trim().toLowerCase();
    if (seen.has(namn)) {
      duplicates.push(doc.ref);
    } else {
      seen.set(namn, doc.ref);
    }
  });

  if (duplicates.length === 0) {
    console.log('Inga dubbletter hittades!');
  } else {
    for (const ref of duplicates) {
      await ref.delete();
      console.log(`Tog bort dubblett: ${ref.path}`);
    }
    console.log(`Totalt borttagna dubbletter: ${duplicates.length}`);
  }
  process.exit(0);
}

removeDuplicateCategories().catch(console.error);
