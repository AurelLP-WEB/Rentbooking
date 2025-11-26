const admin = require('firebase-admin');
const dotenv = require('dotenv');
dotenv.config();

// Initiera Admin SDK (samma serviceAccountKey.json du redan har)
const serviceAccount = require('./serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});
const db = admin.firestore();

async function seed() {
  try {
    console.log('🚀 Startar seeding av BokaRent databas...');
    
    // Kontrollera om data redan finns för att undvika dubbletter
    const existingKategorier = await db.collection('kategorier').limit(1).get();
    if (!existingKategorier.empty) {
      console.log('⚠️  Data finns redan, hoppar över seeding...');
      return;
    }

    // ✅ START COLLECTION - Admin collection för systemhantering
    console.log('📋 Skapar admin collection...');
    await db.collection('admin').doc('system').set({
      version: '2.0.0',
      lastSeed: admin.firestore.FieldValue.serverTimestamp(),
      environment: process.env.NODE_ENV || 'development',
      features: {
        bookingSystem: true,
        paymentIntegration: true,
        reviews: true,
        notifications: true,
        geolocation: true,
        chatSupport: false,
        videoCalls: false,
        subscriptionModel: false
      },
      maintenance: {
        mode: false,
        message: '',
        scheduledAt: null
      },
      analytics: {
        enabled: true,
        trackingId: process.env.REACT_APP_GA_TRACKING_ID || '',
        events: ['page_view', 'booking_created', 'payment_completed', 'review_submitted']
      },
      security: {
        maxLoginAttempts: 5,
        sessionTimeout: 3600,
        requireEmailVerification: true,
        requirePhoneVerification: false
      },
      limits: {
        maxBookingsPerUser: 10,
        maxReviewsPerService: 1,
        maxImagesPerService: 5,
        maxFileSize: 5242880 // 5MB
      }
    });

    // Admin-användare för systemhantering
    await db.collection('admin').doc('users').collection('admins').doc('super-admin').set({
      email: 'admin@bokarent.se',
      role: 'super_admin',
      permissions: ['*'],
      active: true,
      lastLogin: admin.firestore.FieldValue.serverTimestamp(),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      profile: {
        name: 'System Administrator',
        phone: '+46701234567',
        department: 'IT',
        accessLevel: 'full'
      }
    });

    // Admin-logs collection för audit trail
    await db.collection('admin').doc('logs').collection('audit').add({
      action: 'system_seed',
      userId: 'system',
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      details: 'Initial database seeding completed',
      ipAddress: '127.0.0.1',
      userAgent: 'seed-script'
    });

    console.log('✅ Admin collection skapad');

    // 1) Kategorier
    console.log('📂 Skapar kategorier...');
    const kategorier = [
      { namn: 'Privatstäd', beskrivning: 'Städtjänster för privatbostäder', sortIndex: 1, aktiv: true },
      { namn: 'Företagsstäd', beskrivning: 'Professionell städning för företag', sortIndex: 2, aktiv: true },
      { namn: 'Trädgård', beskrivning: 'Trädgårdstjänster och skötsel', sortIndex: 3, aktiv: true },
      { namn: 'Fönsterputs', beskrivning: 'Professionell fönsterputsning', sortIndex: 4, aktiv: true },
      { namn: 'Flyttstäd', beskrivning: 'Städtjänster vid flytt', sortIndex: 5, aktiv: true },
      { namn: 'Kontorsstäd', beskrivning: 'Specialiserad kontorsstädning', sortIndex: 6, aktiv: true },
      { namn: 'Skolor & Dagis', beskrivning: 'Städtjänster för utbildningsinstitutioner', sortIndex: 7, aktiv: true },
      { namn: 'Vård & Omsorg', beskrivning: 'Städtjänster för vårdinstitutioner', sortIndex: 8, aktiv: true }
    ];
    
    for (const kategori of kategorier) {
      await db.collection('kategorier').add({ 
        ...kategori,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      console.log('✅ Skapade kategori:', kategori.namn);
    }

    // 2) Ett exempel-företag
    console.log('🏢 Skapar exempel-företag...');
    const foretagsProfilRef = db.collection('foretagsProfil').doc('foretag123');
    await foretagsProfilRef.set({
      namn: 'Demo Städ & Trädgård AB',
      godkand: true,
      roll: 'foretag',
      email: 'demo@example.com',
      telefon: '08-123456',
      beskrivning: 'Vi erbjuder högkvalitativ städning och trädgårdstjänster med över 10 års erfarenhet. Vårt team av professionella städfirmor garanterar nöjda kunder.',
      adress: {
        gata: 'Företagsgatan 10',
        postnummer: '11122',
        stad: 'Stockholm',
        koordinater: { lat: 59.3293, lng: 18.0686 }
      },
      betyg: 4.5,
      antalRecensioner: 25,
      verifierad: true,
      aktiv: true,
      specialiteter: ['Privatstäd', 'Företagsstäd', 'Trädgård'],
      arbetstider: {
        måndag: { start: '08:00', slut: '17:00' },
        tisdag: { start: '08:00', slut: '17:00' },
        onsdag: { start: '08:00', slut: '17:00' },
        torsdag: { start: '08:00', slut: '17:00' },
        fredag: { start: '08:00', slut: '17:00' },
        lördag: { start: '09:00', slut: '15:00' },
        söndag: { start: null, slut: null }
      },
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    console.log('✅ Skapade exemplet företag: Demo Städ & Trädgård AB');

    // 3) Exempel-tjänster för Demo-företaget
    console.log('🛠️ Skapar exempel-tjänster...');
    const tjanster = [
      { 
        titel: 'Privatstäd 60 min', 
        pris: 450, 
        kategori: 'Privatstäd', 
        beskrivning: 'Grundlig städning av privatbostad inklusive kök, badrum och vardagsrum',
        aktiv: true,
        sortIndex: 1
      },
      { 
        titel: 'Företagsstäd 2h', 
        pris: 900, 
        kategori: 'Företagsstäd', 
        beskrivning: 'Professionell kontorsstädning med fokus på produktivitet och hygien',
        aktiv: true,
        sortIndex: 2
      },
      { 
        titel: 'Gräsklippning 30 min', 
        pris: 300, 
        kategori: 'Trädgård', 
        beskrivning: 'Klippning av mindre gräsytor upp till 100m²',
        aktiv: true,
        sortIndex: 3
      },
      { 
        titel: 'Fönsterputs villa', 
        pris: 800, 
        kategori: 'Fönsterputs', 
        beskrivning: 'Invändigt och utvändigt fönsterputsning för villa',
        aktiv: true,
        sortIndex: 4
      },
      { 
        titel: 'Flyttstäd 3h', 
        pris: 1200, 
        kategori: 'Flyttstäd', 
        beskrivning: 'Komplett flyttstädning av lägenhet eller villa',
        aktiv: true,
        sortIndex: 5
      }
    ];
    
    for (const t of tjanster) {
      await db.collection('foretagTjanster').add({
        foretagsId: 'foretag123',
        ...t,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      console.log('✅ Lade till tjänst:', t.titel);
    }

    // 4) Några lediga tider (nästa 14 dagar)
    console.log('📅 Skapar lediga tider...');
    const startDate = new Date();
    const tider = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];
    
    for (let i = 1; i <= 14; i++) {
      const datum = new Date(startDate);
      datum.setDate(startDate.getDate() + i);
      const datumStr = datum.toISOString().split('T')[0];
      
      for (const tid of tider) {
        await db.collection('ledigaTider').add({
          foretagsId: 'foretag123',
          datum: datumStr,
          tid: tid,
          tillganglig: true,
          createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
    }
    console.log('✅ Lade till lediga tider för nästa 14 dagar');

    // 5) En testkund för enklare testning
    console.log('👤 Skapar testkund...');
    await db.collection('users').doc('testkund123').set({
      email: 'testkund@example.com',
      roll: 'kund',
      verified: true,
      namn: 'Test Kund',
      telefon: '070-123456',
      adress: {
        gata: 'Testgatan 1',
        postnummer: '12345',
        stad: 'Stockholm',
        koordinater: { lat: 59.3293, lng: 18.0686 }
      },
      aktiv: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    console.log('✅ Skapade testkund för testning');

    // 6) En admin-användare
    console.log('👨‍💼 Skapar admin-användare...');
    
    // Skapa admin-användare i Firebase Auth
    const adminUserRecord = await admin.auth().createUser({
      email: 'admin@bokarent.se',
      password: 'admin123456', // Ändra detta lösenord!
      displayName: 'Admin User',
      emailVerified: true
    });

    // Skapa admin-profil i Firestore
    await db.collection('users').doc(adminUserRecord.uid).set({
      email: 'admin@bokarent.se',
      roll: 'admin',
      verified: true,
      namn: 'Admin User',
      telefon: '070-987654',
      aktiv: true,
      permissions: ['user_manage', 'company_manage', 'system_config', 'moderate_content'],
      lastLogin: admin.firestore.FieldValue.serverTimestamp(),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    console.log('✅ Skapade admin-användare med UID:', adminUserRecord.uid);

    // 7) Exempel-recensioner
    console.log('⭐ Skapar exempel-recensioner...');
    const recensioner = [
      {
        kundId: 'testkund123',
        foretagsId: 'foretag123',
        betyg: 5,
        kommentar: 'Fantastisk service! Mycket nöjd med städningen.',
        verifierad: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      },
      {
        kundId: 'testkund123',
        foretagsId: 'foretag123',
        betyg: 4,
        kommentar: 'Bra jobb, rekommenderar!',
        verifierad: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      }
    ];

    for (const recension of recensioner) {
      await db.collection('recensioner').add(recension);
      console.log('✅ Lade till recension');
    }

    // 8) System-konfiguration
    console.log('⚙️ Skapar system-konfiguration...');
    await db.collection('system').doc('config').set({
      appName: 'BokaRent',
      version: '2.0.0',
      maintenance: false,
      features: {
        booking: true,
        payment: true,
        reviews: true,
        notifications: true
      },
      limits: {
        maxBookingsPerDay: 50,
        maxImagesPerService: 5,
        maxFileSize: 5242880
      },
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    console.log('🎉 ✅ Seed klart! Alla collections skapade framgångsrikt.');
    console.log('📊 Sammanfattning:');
    console.log('   - Admin collection: ✅');
    console.log('   - Kategorier: 8 st');
    console.log('   - Exempel-företag: 1 st');
    console.log('   - Tjänster: 5 st');
    console.log('   - Lediga tider: 14 dagar');
    console.log('   - Testkund: 1 st');
    console.log('   - Admin-användare: 1 st');
    console.log('   - Recensioner: 2 st');
    console.log('   - System-konfiguration: ✅');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed misslyckades:', err);
    process.exit(1);
  }
}

seed();
