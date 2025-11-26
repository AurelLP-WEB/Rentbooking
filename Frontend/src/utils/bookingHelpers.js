// Hjälpfunktioner för bokningshantering

// Formatera valuta
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK'
  }).format(amount || 0);
};

// Formatera datum
export const formatDate = (dateInput) => {
  if (!dateInput) return 'Okänt datum';
  
  let date;
  if (dateInput.toDate) {
    date = dateInput.toDate();
  } else if (typeof dateInput === 'string') {
    date = new Date(dateInput);
  } else {
    date = new Date(dateInput);
  }
  
  if (isNaN(date.getTime())) return 'Ogiltigt datum';
  
  return date.toLocaleDateString('sv-SE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

// Hämta statusfärg
export const getStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case 'bekräftad':
    case 'confirmed':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'väntande':
    case 'pending':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    case 'avbokad':
    case 'cancelled':
      return 'bg-red-100 text-red-800 border-red-200';
    case 'slutförd':
    case 'completed':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
}; 