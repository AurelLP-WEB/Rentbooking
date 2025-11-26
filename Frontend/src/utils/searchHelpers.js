// Hjälpfunktioner för SearchPage

// Hjälpfunktion för att formatera adress
export const formatAddress = (address) => {
  if (!address) return '';
  
  if (typeof address === 'string') {
    return address;
  }
  
  if (typeof address === 'object') {
    const { gata, postnummer, stad } = address;
    if (gata && postnummer && stad) {
      return `${gata}, ${postnummer} ${stad}`;
    } else if (stad) {
      return stad;
    }
  }
  
  return '';
};

// Beräkna avstånd mellan två punkter
export const calculateDistance = (lat1, lng1, lat2, lng2) => {
  const R = 6371; // Jordens radie i km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

// Skapa markörer för kartan
export const createMapMarkers = (companies) => {
  return companies.map(f => ({
    lat: f.lat || 59.3293,
    lng: f.lng || 18.0686,
    type: 'company',
    id: f.id,
    popup: `
      <div class="p-2">
        <div class="font-semibold text-lg">${f.namn || ''}</div>
        <div class="text-sm text-gray-600 mb-2">${typeof f.address === 'string' ? f.address : ''}</div>
        <div class="flex items-center gap-1 text-yellow-500 font-bold text-sm">
          <span>★</span> ${f.rating && typeof f.rating === 'number' ? f.rating.toFixed(1) : '–'}
        </div>
        <div class="text-sm text-gray-700 mt-2">${typeof f.description === 'string' ? f.description : ''}</div>
        <div class="text-sm text-green-600 mt-1">Från ${typeof f.minPrice === 'number' ? f.minPrice : 0} kr</div>
      </div>
    `
  }));
};

// Beräkna center för kartan baserat på företag
export const calculateMapCenter = (companies) => {
  return companies.length > 0 
    ? [
        companies.reduce((sum, f) => sum + (f.lat || 59.3293), 0) / companies.length,
        companies.reduce((sum, f) => sum + (f.lng || 18.0686), 0) / companies.length
      ]
    : [59.3293, 18.0686];
}; 