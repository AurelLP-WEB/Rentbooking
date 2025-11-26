/**
 * ✅ FÖRBÄTTRAT: Enhanced Geospatial Utilities
 * Avancerade geografiska beräkningar för BokaRent
 * Version: 2.1 med ytterligare optimizations och nya features
 */

// ✅ ENHANCED: More precise Earth radius constants
const EARTH_RADIUS = {
  km: 6371.0088,          // WGS84 ellipsoid mean radius
  miles: 3958.7613,       // Precise conversion
  m: 6371008.8,           // Meters
  nautical: 3440.0695,    // International nautical miles
  feet: 20902231.0,       // Feet for imperial system
  // ✅ NEW: Additional units
  yards: 6967410.33,      // Yards
  cm: 637100880,          // Centimeters
  mm: 6371008800          // Millimeters
};

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

// ✅ ENHANCED: Performance optimization with LRU cache
class LRUCache {
  constructor(maxSize = 1000) {
    this.maxSize = maxSize;
    this.cache = new Map();
    this.accessOrder = new Map();
    this.accessCounter = 0;
  }

  get(key) {
    if (this.cache.has(key)) {
      this.accessOrder.set(key, ++this.accessCounter);
      return this.cache.get(key);
    }
    return undefined;
  }

  set(key, value) {
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      this.evictLRU();
    }
    
    this.cache.set(key, value);
    this.accessOrder.set(key, ++this.accessCounter);
  }

  evictLRU() {
    let oldestKey = null;
    let oldestAccess = Infinity;
    
    for (const [key, access] of this.accessOrder) {
      if (access < oldestAccess) {
        oldestAccess = access;
        oldestKey = key;
      }
    }
    
    if (oldestKey) {
      this.cache.delete(oldestKey);
      this.accessOrder.delete(oldestKey);
    }
  }

  clear() {
    this.cache.clear();
    this.accessOrder.clear();
    this.accessCounter = 0;
  }

  get size() {
    return this.cache.size;
  }

  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      accessCounter: this.accessCounter,
      keys: Array.from(this.cache.keys())
    };
  }
}

// ✅ ENHANCED: LRU cache instead of simple Map
const distanceCache = new LRUCache(1000);

// ✅ FIX: Svenska städer konstanter som saknades
const svenskaStader = {
  stockholm: { lat: 59.3293, lng: 18.0686 },
  goteborg: { lat: 57.7089, lng: 11.9746 },
  malmo: { lat: 55.6051, lng: 13.0038 },
  uppsala: { lat: 59.8585, lng: 17.6389 },
  linkoping: { lat: 58.4108, lng: 15.6214 },
  vasteras: { lat: 59.6162, lng: 16.5528 },
  orebro: { lat: 59.2753, lng: 15.2134 },
  norrkoping: { lat: 58.5877, lng: 16.1924 },
  helsingborg: { lat: 56.0465, lng: 12.6945 },
  jonkoping: { lat: 57.7826, lng: 14.1618 }
};

/**
 * ✅ FIX: Extract coordinates function som saknades
 * @param {Object|Array} location - Location object or array
 * @returns {Object|null} Extracted coordinates
 */
function extractCoordinates(location) {
  if (!location) return null;

  // Handle different coordinate formats
  if (Array.isArray(location)) {
    if (location.length >= 2) {
      return { lat: location[0], lng: location[1] };
    }
    return null;
  }

  if (typeof location === 'object') {
    // Try different property names
    const lat = location.lat || location.latitude || location.y;
    const lng = location.lng || location.lon || location.longitude || location.x;
    
    if (typeof lat === 'number' && typeof lng === 'number') {
      return { lat, lng };
    }
  }

  return null;
}

/**
 * ✅ ENHANCED: More comprehensive coordinate validation
 * @param {number} lat - Latitud
 * @param {number} lon - Longitud
 * @returns {Object} Enhanced validation result
 */
export function validateCoordinate(lat, lon) {
  const result = {
    isValid: true,
    errors: [],
    warnings: [],
    suggestions: []
  };

  // ✅ ENHANCED: Type validation with more details
  if (typeof lat !== 'number' || typeof lon !== 'number') {
    result.isValid = false;
    result.errors.push(`Koordinater måste vara nummer. Fick: lat=${typeof lat}, lon=${typeof lon}`);
    
    // Try to suggest conversion
    if (typeof lat === 'string' && !isNaN(parseFloat(lat))) {
      result.suggestions.push(`Försök konvertera lat="${lat}" till nummer: ${parseFloat(lat)}`);
    }
    if (typeof lon === 'string' && !isNaN(parseFloat(lon))) {
      result.suggestions.push(`Försök konvertera lon="${lon}" till nummer: ${parseFloat(lon)}`);
    }
  }

  // ✅ ENHANCED: NaN validation with debugging info
  if (isNaN(lat) || isNaN(lon)) {
    result.isValid = false;
    result.errors.push('Koordinater får inte vara NaN');
    if (isNaN(lat)) result.errors.push(`Latitud är NaN: ${lat}`);
    if (isNaN(lon)) result.errors.push(`Longitud är NaN: ${lon}`);
  }

  // ✅ ENHANCED: Range validation with precision
  if (lat < -90 || lat > 90) {
    result.isValid = false;
    result.errors.push(`Latitud måste vara mellan -90 och 90 (fick ${lat})`);
    
    // Suggest common fixes
    if (lat > 90 && lat <= 180) {
      result.suggestions.push(`Möjligt att använda: ${lat - 180} (för södra halvklotet)`);
    }
  }

  if (lon < -180 || lon > 180) {
    result.isValid = false;
    result.errors.push(`Longitud måste vara mellan -180 och 180 (fick ${lon})`);
    
    // Suggest normalization
    const normalized = ((lon + 180) % 360) - 180;
    result.suggestions.push(`Normaliserad longitud: ${normalized}`);
  }

  // ✅ ENHANCED: Additional validations and warnings
  if (Math.abs(lat) > 90 && Math.abs(lon) <= 90) {
    result.warnings.push('Möjligt fel: latitud och longitud kan vara ombytta');
  }

  // Check for suspicious coordinates
  if (lat === 0 && lon === 0) {
    result.warnings.push('Koordinater (0,0) ligger i Atlanten - är detta avsiktligt?');
  }

  // Check for very high precision (might indicate errors)
  const latStr = lat.toString();
  const lonStr = lon.toString();
  if (latStr.includes('.') && latStr.split('.')[1].length > 8) {
    result.warnings.push('Mycket hög precision i latitud - kontrollera noggrannhet');
  }
  if (lonStr.includes('.') && lonStr.split('.')[1].length > 8) {
    result.warnings.push('Mycket hög precision i longitud - kontrollera noggrannhet');
  }

  return result;
}

/**
 * ✅ ENHANCED: Backward compatibility wrapper
 */
export function isValidCoordinate(lat, lon) {
  return validateCoordinate(lat, lon).isValid;
}

/**
 * ✅ ENHANCED: Haversine with improved caching and error context
 */
export function haversine(lat1, lon1, lat2, lon2, unit = 'km') {
  // ✅ ENHANCED: Validation with context
  const validation1 = validateCoordinate(lat1, lon1);
  const validation2 = validateCoordinate(lat2, lon2);
  
  if (!validation1.isValid || !validation2.isValid) {
    const errors = [...validation1.errors, ...validation2.errors];
    const suggestions = [...validation1.suggestions, ...validation2.suggestions];
    
    let errorMessage = `Ogiltiga koordinater: ${errors.join(', ')}`;
    if (suggestions.length > 0) {
      errorMessage += `\nFörslag: ${suggestions.join(', ')}`;
    }
    
    throw new Error(errorMessage);
  }

  // ✅ ENHANCED: Smart caching with rounded keys for better hit rate
  const precision = 6; // ~1 meter precision
  const roundedLat1 = Math.round(lat1 * Math.pow(10, precision)) / Math.pow(10, precision);
  const roundedLon1 = Math.round(lon1 * Math.pow(10, precision)) / Math.pow(10, precision);
  const roundedLat2 = Math.round(lat2 * Math.pow(10, precision)) / Math.pow(10, precision);
  const roundedLon2 = Math.round(lon2 * Math.pow(10, precision)) / Math.pow(10, precision);
  
  const cacheKey = `${roundedLat1}_${roundedLon1}_${roundedLat2}_${roundedLon2}_${unit}`;
  
  const cached = distanceCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  // ✅ ENHANCED: Early returns with more checks
  if (lat1 === lat2 && lon1 === lon2) {
    distanceCache.set(cacheKey, 0);
    return 0;
  }

  // Check for very close points (within ~1cm)
  const latDiff = Math.abs(lat1 - lat2);
  const lonDiff = Math.abs(lon1 - lon2);
  if (latDiff < 0.00001 && lonDiff < 0.00001) {
    const verySmallDistance = 0;
    distanceCache.set(cacheKey, verySmallDistance);
    return verySmallDistance;
  }

  // Get earth radius for unit
  const R = EARTH_RADIUS[unit];
  if (!R) {
    const availableUnits = Object.keys(EARTH_RADIUS).join(', ');
    throw new Error(`Ej stödd enhet: ${unit}. Tillgängliga: ${availableUnits}`);
  }

  // ✅ ENHANCED: Optimized calculation with better precision
  const lat1Rad = lat1 * DEG_TO_RAD;
  const lat2Rad = lat2 * DEG_TO_RAD;
  const dLatRad = (lat2 - lat1) * DEG_TO_RAD;
  const dLonRad = (lon2 - lon1) * DEG_TO_RAD;

  // Use more numerically stable Haversine formula
  const sinDLat = Math.sin(dLatRad * 0.5);
  const sinDLon = Math.sin(dLonRad * 0.5);
  const cosLat1 = Math.cos(lat1Rad);
  const cosLat2 = Math.cos(lat2Rad);
  
  const a = sinDLat * sinDLat + cosLat1 * cosLat2 * sinDLon * sinDLon;
  
  // Use atan2 for better numerical stability
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  // ✅ ENHANCED: Cache with validation
  if (isFinite(distance) && distance >= 0) {
    distanceCache.set(cacheKey, distance);
  }

  return distance;
}

/**
 * ✅ FIX: Calculate distance function som saknades
 * @param {Object} location1 - First location
 * @param {Object} location2 - Second location
 * @param {string} unit - Distance unit
 * @returns {number} Distance between locations
 */
export function calculateDistance(location1, location2, unit = 'km') {
  const coords1 = extractCoordinates(location1);
  const coords2 = extractCoordinates(location2);
  
  if (!coords1 || !coords2) {
    throw new Error('Ogiltiga koordinater för avståndsberäkning');
  }
  
  return haversine(coords1.lat, coords1.lng, coords2.lat, coords2.lng, unit);
}

/**
 * ✅ NEW: Calculate great circle path points between two coordinates
 * @param {Object} start - Starting point
 * @param {Object} end - Ending point  
 * @param {number} numPoints - Number of intermediate points
 * @returns {Array} Array of coordinate points along the path
 */
export function calculateGreatCirclePath(start, end, numPoints = 10) {
  const startCoords = extractCoordinates(start);
  const endCoords = extractCoordinates(end);
  
  if (!startCoords || !endCoords) {
    throw new Error('Ogiltiga koordinater för great circle path');
  }

  const lat1 = startCoords.lat * DEG_TO_RAD;
  const lon1 = startCoords.lng * DEG_TO_RAD;
  const lat2 = endCoords.lat * DEG_TO_RAD;
  const lon2 = endCoords.lng * DEG_TO_RAD;

  const distance = haversine(startCoords.lat, startCoords.lng, endCoords.lat, endCoords.lng, 'km');
  const earthRadius = EARTH_RADIUS.km;
  const d = distance / earthRadius;

  // Handle case where distance is 0 or very small
  if (d === 0 || Math.sin(d) === 0) {
    return [startCoords, endCoords];
  }

  const path = [];
  
  for (let i = 0; i <= numPoints; i++) {
    const f = i / numPoints;
    
    const a = Math.sin((1 - f) * d) / Math.sin(d);
    const b = Math.sin(f * d) / Math.sin(d);
    
    const x = a * Math.cos(lat1) * Math.cos(lon1) + b * Math.cos(lat2) * Math.cos(lon2);
    const y = a * Math.cos(lat1) * Math.sin(lon1) + b * Math.cos(lat2) * Math.sin(lon2);
    const z = a * Math.sin(lat1) + b * Math.sin(lat2);
    
    const lat = Math.atan2(z, Math.sqrt(x * x + y * y));
    const lon = Math.atan2(y, x);
    
    path.push({
      lat: lat * RAD_TO_DEG,
      lng: lon * RAD_TO_DEG,
      progress: f,
      distanceFromStart: distance * f
    });
  }
  
  return path;
}

/**
 * ✅ NEW: Calculate polygon area using shoelace formula
 * @param {Array} polygon - Array of coordinate points
 * @param {string} unit - Unit for area calculation
 * @returns {Object} Area calculation result
 */
export function calculatePolygonArea(polygon, unit = 'km') {
  if (!Array.isArray(polygon) || polygon.length < 3) {
    throw new Error('Polygon måste ha minst 3 punkter');
  }

  // Convert all points to coordinates
  const coords = polygon.map(point => {
    const coord = extractCoordinates(point);
    if (!coord) {
      throw new Error('Ogiltiga koordinater i polygon');
    }
    return coord;
  });

  // Ensure polygon is closed
  const lastPoint = coords[coords.length - 1];
  const firstPoint = coords[0];
  if (lastPoint.lat !== firstPoint.lat || lastPoint.lng !== firstPoint.lng) {
    coords.push(firstPoint);
  }

  // Calculate area using spherical excess
  let area = 0;
  const n = coords.length - 1;
  
  for (let i = 0; i < n; i++) {
    const lat1 = coords[i].lat * DEG_TO_RAD;
    const lat2 = coords[i + 1].lat * DEG_TO_RAD;
    const dLon = (coords[i + 1].lng - coords[i].lng) * DEG_TO_RAD;
    
    area += dLon * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  
  area = Math.abs(area) * EARTH_RADIUS[unit] * EARTH_RADIUS[unit] / 2;

  return {
    area: Math.round(area * 1000) / 1000,
    unit: unit === 'km' ? 'km²' : unit === 'm' ? 'm²' : `${unit}²`,
    formatted: `${(Math.round(area * 1000) / 1000).toLocaleString('sv-SE')} ${unit === 'km' ? 'km²' : unit === 'm' ? 'm²' : `${unit}²`}`,
    perimeter: calculatePolygonPerimeter(coords, unit),
    centroid: calculatePolygonCentroid(coords)
  };
}

/**
 * ✅ NEW: Calculate polygon perimeter
 */
function calculatePolygonPerimeter(coords, unit) {
  let perimeter = 0;
  
  for (let i = 0; i < coords.length - 1; i++) {
    perimeter += haversine(
      coords[i].lat, coords[i].lng,
      coords[i + 1].lat, coords[i + 1].lng,
      unit
    );
  }
  
  return Math.round(perimeter * 1000) / 1000;
}

/**
 * ✅ NEW: Calculate polygon centroid
 */
function calculatePolygonCentroid(coords) {
  let lat = 0;
  let lng = 0;
  const n = coords.length - 1; // Exclude the closing point
  
  for (let i = 0; i < n; i++) {
    lat += coords[i].lat;
    lng += coords[i].lng;
  }
  
  return {
    lat: lat / n,
    lng: lng / n
  };
}

/**
 * ✅ ENHANCED: Performance monitoring and cache management
 */
export function getPerformanceStats() {
  return {
    cache: distanceCache.getStats(),
    constants: {
      earthRadius: EARTH_RADIUS,
      supportedUnits: Object.keys(EARTH_RADIUS)
    },
    memory: {
      cacheMemoryUsage: distanceCache.size * 50, // Rough estimate in bytes
      maxCacheSize: 1000
    }
  };
}

/**
 * ✅ NEW: Warm up cache with common calculations
 */
export function warmUpCache(commonPoints = []) {
  const defaultPoints = [
    svenskaStader.stockholm,
    svenskaStader.goteborg,
    svenskaStader.malmo
  ];
  
  const points = commonPoints.length > 0 ? commonPoints : defaultPoints;
  
  // Pre-calculate distances between common points
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      try {
        calculateDistance(points[i], points[j], 'km');
        calculateDistance(points[i], points[j], 'm');
      } catch (error) {
        // Tyst fel - cache warm-up är inte kritiskt
      }
    }
  }
  
  return distanceCache.size;
}

// ✅ ENHANCED: Export enhanced cache management
export function clearDistanceCache() {
  distanceCache.clear();
  return true;
}

export function getCacheStats() {
  return distanceCache.getStats();
}

// ✅ FIX: Additional utility functions som kan behövas
export function findNearbyLocations(targetLocation, locations, maxDistance, unit = 'km') {
  const targetCoords = extractCoordinates(targetLocation);
  if (!targetCoords) {
    throw new Error('Ogiltiga målkoordinater');
  }

  return locations
    .map(location => {
      const coords = extractCoordinates(location);
      if (!coords) return null;
      
      const distance = haversine(
        targetCoords.lat, targetCoords.lng,
        coords.lat, coords.lng,
        unit
      );
      
      return {
        ...location,
        distance,
        coords
      };
    })
    .filter(item => item && item.distance <= maxDistance)
    .sort((a, b) => a.distance - b.distance);
}

export function getBoundingBox(locations, padding = 0.01) {
  if (!Array.isArray(locations) || locations.length === 0) {
    throw new Error('Minst en plats krävs för bounding box');
  }

  const coords = locations.map(loc => extractCoordinates(loc)).filter(Boolean);
  
  if (coords.length === 0) {
    throw new Error('Inga giltiga koordinater hittades');
  }

  const lats = coords.map(c => c.lat);
  const lngs = coords.map(c => c.lng);

  return {
    north: Math.max(...lats) + padding,
    south: Math.min(...lats) - padding,
    east: Math.max(...lngs) + padding,
    west: Math.min(...lngs) - padding,
    center: {
      lat: (Math.max(...lats) + Math.min(...lats)) / 2,
      lng: (Math.max(...lngs) + Math.min(...lngs)) / 2
    }
  };
}

// Export default för enkel import
export default haversine;

// Export alla konstanter och klasser för avancerad användning
export { EARTH_RADIUS, DEG_TO_RAD, RAD_TO_DEG, svenskaStader, LRUCache };