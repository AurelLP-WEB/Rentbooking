const admin = require('firebase-admin');
const serviceAccount = require('../../serviceAccountKey.json');

// Initiera Firebase Admin SDK
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function migrateServices() {
  console.log('🚀 Startar migrering av tjänster...\n');

  try {
    // Hämta alla tjänster från 'services' samlingen
    const servicesSnapshot = await db.collection('services').get();

    if (servicesSnapshot.empty) {
      console.log('✅ Inga tjänster hittades i "services" samlingen.');
      return;
    }

    console.log(`📊 Hittade ${servicesSnapshot.size} tjänster att migrera.\n`);

    let migratedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    // Loopa genom alla tjänster
    for (const doc of servicesSnapshot.docs) {
      const serviceData = doc.data();
      const serviceId = doc.id;

      console.log(`📝 Bearbetar tjänst: ${serviceData.namn || serviceData.name || 'Namnlös'} (ID: ${serviceId})`);

      try {
        // Kontrollera om tjänsten redan finns i 'foretagTjanster'
        const existingDoc = await db.collection('foretagTjanster').doc(serviceId).get();

        if (existingDoc.exists) {
          console.log(`   ⚠️  Tjänst med ID ${serviceId} finns redan i 'foretagTjanster'. Hoppar över.`);
          skippedCount++;
          continue;
        }

        // Förbereder data för migrering
        const migratedData = {
          ...serviceData,
          // Säkerställ att foretagsID finns och är korrekt
          foretagsID: serviceData.foretagsID || serviceData.foretagsId || serviceData.foretagId || null,
          // Lägg till migreringsmetadata
          migratedAt: admin.firestore.FieldValue.serverTimestamp(),
          originalCollection: 'services'
        };

        // Spara till 'foretagTjanster' samlingen
        await db.collection('foretagTjanster').doc(serviceId).set(migratedData);

        console.log(`   ✅ Migrerad till 'foretagTjanster'`);
        migratedCount++;

      } catch (error) {
        console.error(`   ❌ Fel vid migrering av tjänst ${serviceId}:`, error.message);
        errorCount++;
      }
    }

    // Sammanfattning
    console.log('\n📈 MIGRERING SLUTFÖRD');
    console.log('====================');
    console.log(`✅ Framgångsrikt migrerade: ${migratedCount}`);
    console.log(`⚠️  Hoppade över (fanns redan): ${skippedCount}`);
    console.log(`❌ Fel: ${errorCount}`);
    console.log(`📊 Totalt bearbetade: ${servicesSnapshot.size}`);

    if (migratedCount > 0) {
      console.log('\n🎉 Migrering slutförd! Tjänsterna finns nu i "foretagTjanster" samlingen.');
      console.log('💡 Du kan nu ta bort tjänsterna från "services" samlingen om du vill.');
    }

  } catch (error) {
    console.error('❌ Kritiskt fel under migrering:', error);
  } finally {
    // Stäng Firebase-anslutningen
    await admin.app().delete();
    console.log('\n🔌 Firebase-anslutning stängd.');
  }
}

// Kör migreringen
migrateServices().catch(console.error); 