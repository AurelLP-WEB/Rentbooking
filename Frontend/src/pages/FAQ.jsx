import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  ChevronDown, 
  ChevronUp, 
  HelpCircle, 
  Search,
  BookOpen,
  CreditCard,
  Calendar,
  MessageSquare,
  Shield,
  Phone,
  Mail
} from 'lucide-react';

export default function FAQ() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [openItems, setOpenItems] = useState(new Set());

  const toggleItem = (id) => {
    const newOpenItems = new Set(openItems);
    if (newOpenItems.has(id)) {
      newOpenItems.delete(id);
    } else {
      newOpenItems.add(id);
    }
    setOpenItems(newOpenItems);
  };

  const faqData = [
    {
      id: 1,
      category: 'Bokning',
      question: 'Hur bokar jag en tjänst?',
      answer: 'För att boka en tjänst, bläddra i katalogen, välj en tjänst, klicka på "Välj tid" för att gå till kalendern, välj datum och tid, och följ sedan bokningsprocessen.'
    },
    {
      id: 2,
      category: 'Bokning',
      question: 'Kan jag avboka en bokning?',
      answer: 'Ja, du kan avboka en bokning genom att gå till "Mina bokningar" och klicka på avbokningsknappen. Observera att vissa företag kan ha specifika avbokningsregler.'
    },
    {
      id: 3,
      category: 'Bokning',
      question: 'Hur långt i förväg kan jag boka?',
      answer: 'De flesta företag accepterar bokningar upp till 3 månader i förväg. Vissa företag kan också erbjuda sista minuten-bokningar.'
    },
    {
      id: 4,
      category: 'Betalning',
      question: 'Vilka betalningsmetoder accepteras?',
      answer: 'Vi accepterar betalkort (Visa, Mastercard), Swish och betalning på plats. Alla online-betalningar är säkra och krypterade.'
    },
    {
      id: 5,
      category: 'Betalning',
      question: 'När debiteras mitt kort?',
      answer: 'Ditt kort debiteras när bokningen bekräftas av företaget. Om bokningen avbryts innan bekräftelse debiteras inget.'
    },
    {
      id: 6,
      category: 'Betalning',
      question: 'Kan jag spara betalkort för framtida bokningar?',
      answer: 'Ja, du kan spara dina betalkort i ditt konto för snabbare och säkrare betalning vid framtida bokningar.'
    },
    {
      id: 7,
      category: 'Konto',
      question: 'Hur ändrar jag mina kontouppgifter?',
      answer: 'Gå till "Mitt konto" och klicka på "Inställningar" för att uppdatera din profil, lösenord eller andra kontouppgifter.'
    },
    {
      id: 8,
      category: 'Konto',
      question: 'Hur tar jag bort mitt konto?',
      answer: 'För att ta bort ditt konto, kontakta vår kundtjänst. Observera att detta kommer att ta bort alla dina bokningar och data permanent.'
    },
    {
      id: 9,
      category: 'Säkerhet',
      question: 'Är mina uppgifter säkra?',
      answer: 'Ja, vi använder den senaste krypteringstekniken för att skydda dina personuppgifter och betalningsinformation. Vi följer GDPR och svenska dataskyddslagar.'
    },
    {
      id: 10,
      category: 'Säkerhet',
      question: 'Delar ni mina uppgifter med företagen?',
      answer: 'Vi delar endast nödvändig information med företaget för att slutföra din bokning. Vi säljer aldrig dina uppgifter till tredje part.'
    },
    {
      id: 11,
      category: 'Kommunikation',
      question: 'Hur kontaktar jag ett företag?',
      answer: 'Du kan skicka meddelanden till företag genom att gå till "Mina meddelanden" i ditt konto eller direkt från företagets sida.'
    },
    {
      id: 12,
      category: 'Kommunikation',
      question: 'Får jag bekräftelse på min bokning?',
      answer: 'Ja, du får en bekräftelse via email när bokningen är slutförd. Du kan också se alla dina bokningar under "Mina bokningar".'
    },
    {
      id: 13,
      category: 'Tekniskt',
      question: 'Vad gör jag om appen inte fungerar?',
      answer: 'Prova att uppdatera sidan eller rensa din webbläsares cache. Om problemet kvarstår, kontakta vår support.'
    },
    {
      id: 14,
      category: 'Tekniskt',
      question: 'Fungerar BokaRent på mobil?',
      answer: 'Ja, BokaRent är optimerat för alla enheter inklusive mobiler och surfplattor. Du kan boka tjänster var som helst, när som helst.'
    },
    {
      id: 15,
      category: 'Allmänt',
      question: 'Vad är BokaRent?',
      answer: 'BokaRent är en plattform som kopplar ihop kunder med lokala företag för olika tjänster. Vi gör det enkelt att hitta och boka kvalitetstjänster i ditt område.'
    }
  ];

  const categories = [...new Set(faqData.map(item => item.category))];
  const [selectedCategory, setSelectedCategory] = useState('Alla');

  const filteredData = faqData.filter(item => {
    const matchesSearch = item.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.answer.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'Alla' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(-1)}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900">Vanliga frågor</h1>
              <p className="text-gray-600">Hitta svar på de mest ställda frågorna</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Sökfunktion */}
        <div className="mb-8">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Sök bland frågor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Kategorifilter */}
        <div className="mb-8">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCategory('Alla')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                selectedCategory === 'Alla'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              Alla
            </button>
            {categories.map(category => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  selectedCategory === category
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* FAQ-lista */}
        <div className="space-y-4">
          {filteredData.length === 0 ? (
            <div className="text-center py-12">
              <HelpCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Inga resultat hittades</h3>
              <p className="text-gray-500">Prova att söka på andra ord eller välj en annan kategori.</p>
            </div>
          ) : (
            filteredData.map((item) => (
              <div key={item.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <button
                  onClick={() => toggleItem(item.id)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between hover:bg-gray-50 transition-colors"
                >
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">{item.question}</h3>
                    <span className="inline-block px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                      {item.category}
                    </span>
                  </div>
                  {openItems.has(item.id) ? (
                    <ChevronUp className="w-5 h-5 text-gray-400 flex-shrink-0 ml-4" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400 flex-shrink-0 ml-4" />
                  )}
                </button>
                {openItems.has(item.id) && (
                  <div className="px-6 pb-4">
                    <div className="border-t border-gray-100 pt-4">
                      <p className="text-gray-700 leading-relaxed">{item.answer}</p>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Kontakta support */}
        <div className="mt-12 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-6">
          <div className="text-center">
            <HelpCircle className="w-12 h-12 text-blue-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-blue-800 mb-2">Hittade du inte svaret?</h3>
            <p className="text-blue-700 mb-6">
              Kontakta vår support så hjälper vi dig vidare!
            </p>
            <div className="flex justify-center">
              <button
                onClick={() => navigate('/kontakt')}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                <Phone className="w-4 h-4" />
                Kontakta support
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 