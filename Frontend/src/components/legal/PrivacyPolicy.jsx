import React from 'react';

const PrivacyPolicy = () => {
  const currentDate = new Date().toLocaleDateString('sv-SE');

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow-lg rounded-lg overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-8">
            <h1 className="text-3xl font-bold text-white">Integritetspolicy</h1>
            <p className="text-blue-100 mt-2">
              Senast uppdaterad: {currentDate}
            </p>
          </div>

          {/* Content */}
          <div className="px-6 py-8 prose prose-lg max-w-none">
            
            {/* Inledning */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">1. Inledning</h2>
              <p className="text-gray-700 leading-relaxed">
                BokaRent ("vi", "oss", "vår") respekterar din integritet och är engagerade i att skydda dina personuppgifter. 
                Denna integritetspolicy förklarar hur vi samlar in, använder, delar och skyddar dina personuppgifter när du 
                använder vår tjänst BokaRent (www.bokarent.se).
              </p>
              <p className="text-gray-700 leading-relaxed mt-4">
                Denna policy följer Dataskyddsförordningen (GDPR) och svensk dataskyddslagstiftning.
              </p>
            </section>

            {/* Ansvarig för personuppgiftsbehandling */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">2. Personuppgiftsansvarig</h2>
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-gray-700">
                  <strong>BokaRent AB</strong><br/>
                  Organisationsnummer: [ORG-NUMMER]<br/>
                  Adress: [FÖRETAGSADRESS]<br/>
                  E-post: privacy@bokarent.se<br/>
                  Telefon: [TELEFONNUMMER]
                </p>
              </div>
            </section>

            {/* Vilka personuppgifter vi samlar in */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">3. Vilka personuppgifter samlar vi in?</h2>
              
              <h3 className="text-xl font-semibold text-gray-800 mb-3">3.1 Uppgifter du lämnar till oss</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2">
                <li><strong>Kontouppgifter:</strong> Namn, e-postadress, telefonnummer, lösenord</li>
                <li><strong>Profiluppgifter:</strong> Profilbild, adress, preferenser</li>
                <li><strong>Bokningsuppgifter:</strong> Tjänstebokningar, datum, tid, kommentarer</li>
                <li><strong>Betalningsuppgifter:</strong> Faktureringsadress (inga kortuppgifter lagras hos oss)</li>
                <li><strong>Kommunikation:</strong> Meddelanden, recensioner, kundtjänstkorrespondens</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-800 mb-3 mt-6">3.2 Uppgifter vi samlar in automatiskt</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2">
                <li><strong>Teknisk information:</strong> IP-adress, webbläsartyp, enhetstyp</li>
                <li><strong>Användningsdata:</strong> Sidor du besöker, tid på webbplatsen, klickdata</li>
                <li><strong>Platsdata:</strong> Ungefärlig plats (endast med ditt samtycke)</li>
                <li><strong>Cookies:</strong> Se vår cookie-policy nedan</li>
              </ul>
            </section>

            {/* Varför behandlar vi dina personuppgifter */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">4. Varför behandlar vi dina personuppgifter?</h2>
              
              <div className="space-y-4">
                <div className="border-l-4 border-green-500 pl-4">
                  <h3 className="font-semibold text-gray-800">4.1 Kontraktsgrundad behandling</h3>
                  <p className="text-gray-700">För att fullgöra vårt avtal med dig genom att:</p>
                  <ul className="list-disc pl-6 text-gray-700">
                    <li>Tillhandahålla bokningtjänster</li>
                    <li>Behandla betalningar</li>
                    <li>Hantera kundtjänst</li>
                    <li>Skicka bokningsbekräftelser och påminnelser</li>
                  </ul>
                </div>

                <div className="border-l-4 border-blue-500 pl-4">
                  <h3 className="font-semibold text-gray-800">4.2 Berättigade intressen</h3>
                  <p className="text-gray-700">För våra berättigade affärsintressen:</p>
                  <ul className="list-disc pl-6 text-gray-700">
                    <li>Förbättra våra tjänster och användarupplevelse</li>
                    <li>Säkerhet och bedrägeriförebyggande</li>
                    <li>Analytics och användningsstatistik</li>
                    <li>Marknadsföring till befintliga kunder</li>
                  </ul>
                </div>

                <div className="border-l-4 border-purple-500 pl-4">
                  <h3 className="font-semibold text-gray-800">4.3 Samtycke</h3>
                  <p className="text-gray-700">Med ditt uttryckliga samtycke för:</p>
                  <ul className="list-disc pl-6 text-gray-700">
                    <li>Marknadsföring via e-post till nya kunder</li>
                    <li>Platsbaserade tjänster</li>
                    <li>Icke-nödvändiga cookies</li>
                  </ul>
                </div>

                <div className="border-l-4 border-orange-500 pl-4">
                  <h3 className="font-semibold text-gray-800">4.4 Rättslig förpliktelse</h3>
                  <p className="text-gray-700">För att uppfylla rättsliga krav såsom:</p>
                  <ul className="list-disc pl-6 text-gray-700">
                    <li>Bokföringslagen</li>
                    <li>Skatteregler</li>
                    <li>Konsumentskydd</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* Delning av personuppgifter */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">5. Delning av personuppgifter</h2>
              <p className="text-gray-700 mb-4">Vi delar dina personuppgifter endast när det är nödvändigt:</p>
              
              <div className="grid gap-4">
                <div className="bg-yellow-50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 mb-2">5.1 Tjänsteleverantörer</h3>
                  <ul className="list-disc pl-6 text-gray-700">
                    <li><strong>Stripe:</strong> Betalningshantering (PCI DSS-certifierad)</li>
                    <li><strong>Firebase:</strong> Databas och autentisering (Google Cloud)</li>
                    <li><strong>EmailJS:</strong> E-postutskick (kommer ersättas)</li>
                  </ul>
                </div>

                <div className="bg-green-50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 mb-2">5.2 Företag på plattformen</h3>
                  <p className="text-gray-700">
                    När du bokar en tjänst delar vi nödvändig information (namn, telefon, bokningsdetaljer) 
                    med det relevanta företaget för att de ska kunna utföra tjänsten.
                  </p>
                </div>

                <div className="bg-red-50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 mb-2">5.3 Rättsliga krav</h3>
                  <p className="text-gray-700">
                    Vi kan behöva dela uppgifter om vi är rättsligt skyldiga att göra det eller för att 
                    skydda våra rättigheter och säkerhet.
                  </p>
                </div>
              </div>
            </section>

            {/* Datalagring */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">6. Hur länge lagrar vi dina uppgifter?</h2>
              
              <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 rounded-lg">
                <table className="min-w-full divide-y divide-gray-300">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Datatyp
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Lagringstid
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    <tr>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">Kontouppgifter</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">Tills kontot raderas</td>
                    </tr>
                    <tr className="bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">Bokningshistorik</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">3 år (bokföringslagen)</td>
                    </tr>
                    <tr>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">Betalningsdata</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">7 år (skatteregler)</td>
                    </tr>
                    <tr className="bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">Marknadsföring</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">Tills samtycke återkallas</td>
                    </tr>
                    <tr>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">Loggar och analytics</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">12 månader</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* Dina rättigheter */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">7. Dina rättigheter enligt GDPR</h2>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h3 className="font-semibold text-blue-800 mb-2">🔍 Rätt till information</h3>
                  <p className="text-blue-700 text-sm">Du har rätt att få information om vilka uppgifter vi behandlar.</p>
                </div>

                <div className="bg-green-50 p-4 rounded-lg">
                  <h3 className="font-semibold text-green-800 mb-2">📄 Rätt till registerutdrag</h3>
                  <p className="text-green-700 text-sm">Du kan begära en kopia av alla uppgifter vi har om dig.</p>
                </div>

                <div className="bg-yellow-50 p-4 rounded-lg">
                  <h3 className="font-semibold text-yellow-800 mb-2">✏️ Rätt till rättelse</h3>
                  <p className="text-yellow-700 text-sm">Du kan begära att felaktiga uppgifter rättas.</p>
                </div>

                <div className="bg-red-50 p-4 rounded-lg">
                  <h3 className="font-semibold text-red-800 mb-2">🗑️ Rätt till radering</h3>
                  <p className="text-red-700 text-sm">Du kan begära att dina uppgifter raderas ("rätten att bli glömd").</p>
                </div>

                <div className="bg-purple-50 p-4 rounded-lg">
                  <h3 className="font-semibold text-purple-800 mb-2">⏸️ Rätt till begränsning</h3>
                  <p className="text-purple-700 text-sm">Du kan begära att behandlingen av dina uppgifter begränsas.</p>
                </div>

                <div className="bg-indigo-50 p-4 rounded-lg">
                  <h3 className="font-semibold text-indigo-800 mb-2">📤 Rätt till dataportabilitet</h3>
                  <p className="text-indigo-700 text-sm">Du kan få dina uppgifter i ett strukturerat format.</p>
                </div>
              </div>

              <div className="mt-6 bg-gray-100 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-800 mb-2">Hur du utövar dina rättigheter</h3>
                <p className="text-gray-700">
                  För att utöva någon av dina rättigheter, kontakta oss på: 
                  <a href="mailto:privacy@bokarent.se" className="text-blue-600 hover:underline ml-1">
                    privacy@bokarent.se
                  </a>
                </p>
                <p className="text-gray-700 mt-2">
                  Vi kommer att svara på din begäran inom 30 dagar. Om du inte är nöjd med vårt svar 
                  har du rätt att lämna klagomål till Integritetsskyddsmyndigheten (IMY).
                </p>
              </div>
            </section>

            {/* Säkerhet */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">8. Säkerhet</h2>
              <p className="text-gray-700 mb-4">Vi skyddar dina personuppgifter genom:</p>
              
              <div className="grid md:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="bg-green-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-2xl">🔒</span>
                  </div>
                  <h3 className="font-semibold text-gray-800">Kryptering</h3>
                  <p className="text-gray-600 text-sm">SSL/TLS-kryptering för all datatrafik</p>
                </div>

                <div className="text-center">
                  <div className="bg-blue-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-2xl">🛡️</span>
                  </div>
                  <h3 className="font-semibold text-gray-800">Åtkomstkontroll</h3>
                  <p className="text-gray-600 text-sm">Begränsad åtkomst baserat på behov</p>
                </div>

                <div className="text-center">
                  <div className="bg-purple-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-2xl">📊</span>
                  </div>
                  <h3 className="font-semibold text-gray-800">Övervakning</h3>
                  <p className="text-gray-600 text-sm">Kontinuerlig säkerhetsövervakning</p>
                </div>
              </div>
            </section>

            {/* Cookies */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">9. Cookies</h2>
              <p className="text-gray-700 mb-4">Vi använder cookies för att förbättra din upplevelse:</p>
              
              <div className="space-y-3">
                <div className="flex items-start space-x-3">
                  <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-xs font-medium">Nödvändiga</span>
                  <div>
                    <p className="text-gray-700 text-sm">Krävs för att webbplatsen ska fungera (inloggning, säkerhet)</p>
                  </div>
                </div>
                
                <div className="flex items-start space-x-3">
                  <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-medium">Funktionella</span>
                  <div>
                    <p className="text-gray-700 text-sm">Kommer ihåg dina preferenser och inställningar</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded text-xs font-medium">Analytics</span>
                  <div>
                    <p className="text-gray-700 text-sm">Hjälper oss förstå hur webbplatsen används (Google Analytics)</p>
                  </div>
                </div>
              </div>

              <p className="text-gray-700 mt-4">
                Du kan hantera dina cookie-preferenser genom vårt cookie-banner eller i dina webbläsarinställningar.
              </p>
            </section>

            {/* Ändringar */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">10. Ändringar av denna policy</h2>
              <p className="text-gray-700">
                Vi kan uppdatera denna integritetspolicy från tid till annan. Väsentliga ändringar kommer att 
                meddelas via e-post eller genom ett meddelande på vår webbplats. Den senaste versionen finns 
                alltid tillgänglig på denna sida.
              </p>
            </section>

            {/* Kontakt */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">11. Kontakta oss</h2>
              <div className="bg-blue-50 p-6 rounded-lg">
                <p className="text-gray-700 mb-4">
                  Om du har frågor om denna integritetspolicy eller vår behandling av personuppgifter, 
                  tveka inte att kontakta oss:
                </p>
                
                <div className="space-y-2 text-gray-700">
                  <p><strong>E-post:</strong> privacy@bokarent.se</p>
                  <p><strong>Telefon:</strong> [TELEFONNUMMER]</p>
                  <p><strong>Post:</strong> BokaRent AB, [ADRESS]</p>
                </div>

                <p className="text-gray-600 text-sm mt-4">
                  Du kan också kontakta Integritetsskyddsmyndigheten (IMY) om du har klagomål: 
                  <a href="https://www.imy.se" className="text-blue-600 hover:underline ml-1" target="_blank" rel="noopener noreferrer">
                    www.imy.se
                  </a>
                </p>
              </div>
            </section>

          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy; 