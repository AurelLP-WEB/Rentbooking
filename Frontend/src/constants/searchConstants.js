// Konstanter för SearchPage
export const PER_PAGE = 10;

export const SORT_OPTIONS = [
  { value: '', label: 'Standard' },
  { value: 'name', label: 'Namn A-Ö' },
  { value: 'rating', label: 'Högst betyg' },
  { value: 'newest', label: 'Nyast först' },
  { value: 'distance', label: 'Närmast först' },
  { value: 'price', label: 'Lägst pris först' },
];

// Fördefinierade kategorier
export const CATEGORIES = [
  'Hemstädning', 'Flyttstäd', 'Trädgård', 'Kemtvätt', 'Kontorsstädning', 
  'Fönsterputs', 'Mattvätt', 'Byggstädning', 'Trappstädning', 'Storstädning',
  'Slutstädning', 'Bil', 'Båt'
];

// Svenska städer
export const SWEDISH_CITIES = [
  'Stockholm', 'Göteborg', 'Malmö', 'Uppsala', 'Linköping', 'Västerås', 
  'Örebro', 'Norrköping', 'Helsingborg', 'Jönköping', 'Umeå', 'Lund'
]; 