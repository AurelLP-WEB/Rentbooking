// Levenshtein distance för fuzzy search
export const levenshteinDistance = (str1, str2) => {
  const matrix = [];
  
  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[str2.length][str1.length];
};

// Förbättrad fuzzy search-funktion med exakt matchning först
export const fuzzySearch = (text, searchTerm) => {
  // Säkerhetskontroll för searchTerm
  if (!searchTerm || typeof searchTerm !== 'string' || searchTerm.length < 2) return false;
  
  // Säkerhetskontroll för text
  if (!text || typeof text !== 'string') return false;
  
  const searchLower = searchTerm.toLowerCase().trim();
  const textLower = text.toLowerCase();
  
  // Exakt matchning först
  if (textLower.includes(searchLower)) return true;
  
  // För korta söktermer, använd bara exakt matchning
  if (searchLower.length <= 3) return false;
  
  // Fuzzy search för felstavningar (bara för längre ord)
  const searchWords = searchLower.split(' ').filter(word => word.length >= 3);
  const textWords = textLower.split(' ');
  
  // Kontrollera om minst 80% av sökorden matchar (striktare än förut)
  let matchCount = 0;
  for (const searchWord of searchWords) {
    for (const textWord of textWords) {
      // Mer strikt Levenshtein distance - bara 1 fel tillåtet för korta ord
      const maxDistance = searchWord.length <= 4 ? 1 : Math.floor(searchWord.length * 0.2);
      if (levenshteinDistance(searchWord, textWord) <= maxDistance) {
        matchCount++;
        break;
      }
    }
  }
  
  return matchCount >= Math.ceil(searchWords.length * 0.8);
};

// Avancerad service matchning för tjänster och kalenderhändelser
export const advancedServiceMatch = (text, searchTerm) => {
  if (!searchTerm || !text) return false;
  
  const searchLower = searchTerm.toLowerCase().trim();
  const textLower = text.toLowerCase();
  
  // 1. Exakt matchning
  if (textLower.includes(searchLower)) return true;
  
  // 2. Börjar med sökterm
  if (textLower.startsWith(searchLower)) return true;
  
  // 3. Partiell matchning i början av ord (t.ex. "kök" hittar "köksstädning")
  const words = textLower.split(/[\s-_]+/);
  for (const word of words) {
    if (word.startsWith(searchLower)) return true;
  }
  
  // 4. Partiell matchning någonstans i ord
  for (const word of words) {
    if (word.includes(searchLower)) return true;
  }
  
  return false;
};

// Avancerad event matchning för kalenderhändelser
export const advancedEventMatch = (text, searchTerm) => {
  if (!searchTerm || !text) return false;
  
  const searchLower = searchTerm.toLowerCase().trim();
  const textLower = text.toLowerCase();
  
  // 1. Exakt matchning
  if (textLower.includes(searchLower)) return true;
  
  // 2. Börjar med sökterm
  if (textLower.startsWith(searchLower)) return true;
  
  // 3. Partiell matchning i början av ord
  const words = textLower.split(/[\s-_]+/);
  for (const word of words) {
    if (word.startsWith(searchLower)) return true;
  }
  
  // 4. Partiell matchning någonstans i ord
  for (const word of words) {
    if (word.includes(searchLower)) return true;
  }
  
  return false;
}; 