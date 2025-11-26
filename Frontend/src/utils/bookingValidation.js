// 📅 BOOKING VALIDATION UTILITY
// Omfattande validering av bokningar med arbetstider och helgdagar

import { debug, warn, error as logError } from './logger';
import { db } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';

// Svenska helgdagar och konfiguration
const BOOKING_CONFIG = {
  DEFAULT_BUSINESS_HOURS: {
    monday: { open: '08:00', close: '17:00', closed: false },
    tuesday: { open: '08:00', close: '17:00', closed: false },
    wednesday: { open: '08:00', close: '17:00', closed: false },
    thursday: { open: '08:00', close: '17:00', closed: false },
    friday: { open: '08:00', close: '17:00', closed: false },
    saturday: { open: '09:00', close: '15:00', closed: false },
    sunday: { open: '10:00', close: '14:00', closed: true }
  },
  MIN_ADVANCE_BOOKING: 2 * 60 * 60 * 1000, // 2 timmar i förväg
  MAX_ADVANCE_BOOKING: 90 * 24 * 60 * 60 * 1000, // 90 dagar i förväg
  SLOT_DURATION: 30, // 30 minuter slots
  BUFFER_TIME: 15, // 15 minuter buffer mellan bokningar
  HOLIDAY_BOOKING_RESTRICTION: true
};

// Svenska helgdagar (automatisk beräkning)
const SWEDISH_HOLIDAYS = {
  // Fasta helgdagar
  fixed: [
    { month: 1, day: 1, name: 'Nyårsdagen' },
    { month: 1, day: 6, name: 'Trettondedag jul' },
    { month: 5, day: 1, name: 'Första maj' },
    { month: 6, day: 6, name: 'Nationaldagen' },
    { month: 12, day: 24, name: 'Julafton' },
    { month: 12, day: 25, name: 'Juldagen' },
    { month: 12, day: 26, name: 'Annandag jul' },
    { month: 12, day: 31, name: 'Nyårsafton' }
  ],
  // Rörliga helgdagar (beräknas dynamiskt)
  movable: [
    'easter_monday', 'ascension_day', 'whit_monday', 'midsummer_eve', 'midsummer_day', 'all_saints_day'
  ]
};

/**
 * Booking Validation Manager Class
 */
class BookingValidationManager {
  constructor() {
    this.holidayCache = new Map();
    this.businessHoursCache = new Map();
    this.initialized = false;
  }

  /**
   * Initialisera validation manager
   */
  async initialize() {
    if (this.initialized) return;

    try {
      // Pre-cache helgdagar för aktuellt och nästa år
      const currentYear = new Date().getFullYear();
      await this.cacheHolidays(currentYear);
      await this.cacheHolidays(currentYear + 1);
      
      this.initialized = true;
      debug('📅 Booking Validation Manager initialized');
    } catch (error) {
      logError('Failed to initialize Booking Validation Manager:', error);
    }
  }

  /**
   * Huvudvalidering för bokningar
   */
  async validateBooking(bookingData) {
    try {
      const {
        companyId,
        serviceId,
        date,
        time,
        duration = BOOKING_CONFIG.SLOT_DURATION,
        customerId
      } = bookingData;

      const validationResults = {
        isValid: true,
        errors: [],
        warnings: [],
        suggestions: []
      };

      // 1. Grundläggande validering
      const basicValidation = this.validateBasicBookingData(bookingData);
      if (!basicValidation.isValid) {
        validationResults.isValid = false;
        validationResults.errors.push(...basicValidation.errors);
      }

      // 2. Datum och tidsvalidering
      const dateTimeValidation = await this.validateDateTime(date, time, duration);
      if (!dateTimeValidation.isValid) {
        validationResults.isValid = false;
        validationResults.errors.push(...dateTimeValidation.errors);
      }

      // 3. Företagets arbetstider
      if (companyId) {
        const businessHoursValidation = await this.validateBusinessHours(companyId, date, time, duration);
        if (!businessHoursValidation.isValid) {
          validationResults.isValid = false;
          validationResults.errors.push(...businessHoursValidation.errors);
        }
        validationResults.warnings.push(...businessHoursValidation.warnings);
      }

      // 4. Helgdagar och lediga dagar
      const holidayValidation = await this.validateHolidays(companyId, date);
      if (!holidayValidation.isValid) {
        validationResults.isValid = false;
        validationResults.errors.push(...holidayValidation.errors);
      }

      // 5. Tillgänglighet och dubbelbokningar
      const availabilityValidation = await this.validateAvailability(serviceId, date, time, duration);
      if (!availabilityValidation.isValid) {
        validationResults.isValid = false;
        validationResults.errors.push(...availabilityValidation.errors);
      }

      // 6. Tjänst-specifik validering
      if (serviceId) {
        const serviceValidation = await this.validateServiceSpecific(serviceId, date, time);
        if (!serviceValidation.isValid) {
          validationResults.isValid = false;
          validationResults.errors.push(...serviceValidation.errors);
        }
      }

      // 7. Kapacitetsvalidering
      const capacityValidation = await this.validateCapacity(companyId, date, time);
      validationResults.warnings.push(...capacityValidation.warnings);
      validationResults.suggestions.push(...capacityValidation.suggestions);

      debug('📅 Booking validation completed:', {
        isValid: validationResults.isValid,
        errorsCount: validationResults.errors.length,
        warningsCount: validationResults.warnings.length
      });

      return validationResults;
    } catch (error) {
      logError('Booking validation failed:', error);
      return {
        isValid: false,
        errors: ['Ett tekniskt fel uppstod vid validering av bokningen'],
        warnings: [],
        suggestions: []
      };
    }
  }

  /**
   * Grundläggande datavalidering
   */
  validateBasicBookingData(bookingData) {
    const errors = [];
    const { date, time, duration } = bookingData;

    // Datum validering
    if (!date) {
      errors.push('Datum är obligatoriskt');
    } else {
      const bookingDate = new Date(date);
      if (isNaN(bookingDate.getTime())) {
        errors.push('Ogiltigt datumformat');
      }
    }

    // Tid validering
    if (!time) {
      errors.push('Tid är obligatorisk');
    } else if (!/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(time)) {
      errors.push('Ogiltigt tidformat (använd HH:MM)');
    }

    // Duration validering
    if (duration && (duration < 15 || duration > 480)) {
      errors.push('Varaktighet måste vara mellan 15 minuter och 8 timmar');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Datum och tidsvalidering
   */
  async validateDateTime(date, time, duration) {
    const errors = [];
    const warnings = [];

    try {
      const bookingDateTime = new Date(`${date}T${time}:00`);
      const now = new Date();

      // Kontrollera att datum/tid är i framtiden
      const minAdvanceTime = new Date(now.getTime() + BOOKING_CONFIG.MIN_ADVANCE_BOOKING);
      if (bookingDateTime < minAdvanceTime) {
        const hoursNeeded = Math.ceil(BOOKING_CONFIG.MIN_ADVANCE_BOOKING / (60 * 60 * 1000));
        errors.push(`Bokning måste göras minst ${hoursNeeded} timmar i förväg`);
      }

      // Kontrollera max advance booking
      const maxAdvanceTime = new Date(now.getTime() + BOOKING_CONFIG.MAX_ADVANCE_BOOKING);
      if (bookingDateTime > maxAdvanceTime) {
        const daysMax = Math.floor(BOOKING_CONFIG.MAX_ADVANCE_BOOKING / (24 * 60 * 60 * 1000));
        errors.push(`Bokning kan inte göras mer än ${daysMax} dagar i förväg`);
      }

      // Kontrollera att tiden är inom rimliga gränser
      const [hour, minute] = time.split(':').map(Number);
      if (hour < 6 || hour > 23) {
        warnings.push('Bokningar utanför 06:00-23:00 kan ha begränsad tillgänglighet');
      }

      // Kontrollera att sluttiden är rimlig
      const endTime = new Date(bookingDateTime.getTime() + (duration * 60 * 1000));
      if (endTime.getHours() > 22) {
        warnings.push('Bokningen slutar sent på kvällen - kontrollera företagets öppettider');
      }

    } catch (error) {
      errors.push('Fel vid validering av datum och tid');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validera mot företagets arbetstider
   */
  async validateBusinessHours(companyId, date, time, duration) {
    const errors = [];
    const warnings = [];

    try {
      const businessHours = await this.getBusinessHours(companyId);
      const bookingDate = new Date(date);
      const dayOfWeek = this.getDayOfWeek(bookingDate);
      const dayHours = businessHours[dayOfWeek];

      // Kontrollera om företaget är stängt denna dag
      if (dayHours.closed) {
        errors.push(`Företaget är stängt på ${this.getDayName(dayOfWeek)}`);
        return { isValid: false, errors, warnings };
      }

      // Kontrollera öppettider
      const [bookingHour, bookingMinute] = time.split(':').map(Number);
      const [openHour, openMinute] = dayHours.open.split(':').map(Number);
      const [closeHour, closeMinute] = dayHours.close.split(':').map(Number);

      const bookingTimeMinutes = bookingHour * 60 + bookingMinute;
      const openTimeMinutes = openHour * 60 + openMinute;
      const closeTimeMinutes = closeHour * 60 + closeMinute;

      // Kontrollera att bokningen startar inom öppettider
      if (bookingTimeMinutes < openTimeMinutes) {
        errors.push(`Företaget öppnar ${dayHours.open} på ${this.getDayName(dayOfWeek)}`);
      }

      // Kontrollera att bokningen slutar innan stängning
      const endTimeMinutes = bookingTimeMinutes + duration;
      if (endTimeMinutes > closeTimeMinutes) {
        errors.push(`Bokningen skulle sluta efter stängning (${dayHours.close})`);
      }

      // Varning för bokningar nära stängning
      if (endTimeMinutes > closeTimeMinutes - 30) {
        warnings.push('Bokningen slutar nära stängningstid - kontakta företaget för bekräftelse');
      }

    } catch (error) {
      warn('Failed to validate business hours:', error);
      warnings.push('Kunde inte kontrollera företagets öppettider');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validera mot helgdagar
   */
  async validateHolidays(companyId, date) {
    const errors = [];
    const warnings = [];

    try {
      const bookingDate = new Date(date);
      const holidays = await this.getHolidaysForYear(bookingDate.getFullYear());
      
      // Kontrollera om datum är en helgdag
      const holiday = holidays.find(h => 
        h.date.getDate() === bookingDate.getDate() &&
        h.date.getMonth() === bookingDate.getMonth()
      );

      if (holiday) {
        if (BOOKING_CONFIG.HOLIDAY_BOOKING_RESTRICTION) {
          errors.push(`${holiday.name} - bokningar är begränsade på helgdagar`);
        } else {
          warnings.push(`${holiday.name} - kontrollera företagets tillgänglighet`);
        }
      }

      // Kontrollera helger (lördag/söndag)
      const dayOfWeek = bookingDate.getDay();
      if (dayOfWeek === 0) { // Söndag
        warnings.push('Söndagsbokningar kan ha begränsad tillgänglighet');
      } else if (dayOfWeek === 6) { // Lördag
        warnings.push('Lördagsbokningar kan ha andra öppettider');
      }

      // Kontrollera företagets specifika lediga dagar
      if (companyId) {
        const companyHolidays = await this.getCompanySpecificHolidays(companyId, bookingDate);
        for (const companyHoliday of companyHolidays) {
          if (this.isSameDate(bookingDate, companyHoliday.date)) {
            errors.push(companyHoliday.reason || 'Företaget är ledigt denna dag');
          }
        }
      }

    } catch (error) {
      warn('Failed to validate holidays:', error);
      warnings.push('Kunde inte kontrollera helgdagar');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validera tillgänglighet och dubbelbokningar
   */
  async validateAvailability(serviceId, date, time, duration) {
    const errors = [];

    try {
      // Kontrollera befintliga bokningar
      const existingBookings = await this.getExistingBookings(serviceId, date);
      
      const bookingStart = this.timeToMinutes(time);
      const bookingEnd = bookingStart + duration;

      for (const booking of existingBookings) {
        const existingStart = this.timeToMinutes(booking.time);
        const existingEnd = existingStart + (booking.duration || BOOKING_CONFIG.SLOT_DURATION);

        // Kontrollera överlappning med buffer
        const bufferStart = existingStart - BOOKING_CONFIG.BUFFER_TIME;
        const bufferEnd = existingEnd + BOOKING_CONFIG.BUFFER_TIME;

        if ((bookingStart < bufferEnd) && (bookingEnd > bufferStart)) {
          errors.push(`Tiden överlappar med en befintlig bokning (${booking.time})`);
        }
      }

    } catch (error) {
      warn('Failed to validate availability:', error);
      errors.push('Kunde inte kontrollera tillgänglighet');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Tjänst-specifik validering
   */
  async validateServiceSpecific(serviceId, date, time) {
    const errors = [];

    try {
      const serviceDoc = await getDoc(doc(db, 'foretagTjanster', serviceId));
      
      if (!serviceDoc.exists()) {
        errors.push('Tjänsten kunde inte hittas');
        return { isValid: false, errors };
      }

      const service = serviceDoc.data();

      // Kontrollera om tjänsten är aktiv
      if (!service.aktiv) {
        errors.push('Tjänsten är inte längre tillgänglig');
      }

      // Kontrollera tjänst-specifika restriktioner
      if (service.minAdvanceHours) {
        const bookingDateTime = new Date(`${date}T${time}:00`);
        const minTime = new Date(Date.now() + (service.minAdvanceHours * 60 * 60 * 1000));
        
        if (bookingDateTime < minTime) {
          errors.push(`Tjänsten kräver minst ${service.minAdvanceHours} timmars förvarning`);
        }
      }

      // Kontrollera maxantal deltagare om specificerat
      if (service.maxParticipants) {
        // Detta kommer att kontrolleras mot faktiska deltagarantal i booking request
      }

    } catch (error) {
      warn('Failed to validate service specific rules:', error);
      errors.push('Kunde inte validera tjänst-specifika regler');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Kapacitetsvalidering
   */
  async validateCapacity(companyId, date, time) {
    const warnings = [];
    const suggestions = [];

    try {
      // Kontrollera daglig kapacitet
      const dayBookings = await this.getDayBookings(companyId, date);
      
      if (dayBookings.length > 8) {
        warnings.push('Hög bokningsfrekvens denna dag - längre väntetid kan förekomma');
      }

      // Kontrollera timslots runt den valda tiden
      const nearbyBookings = dayBookings.filter(booking => {
        const bookingTime = this.timeToMinutes(booking.time);
        const requestedTime = this.timeToMinutes(time);
        return Math.abs(bookingTime - requestedTime) <= 60; // Inom 1 timme
      });

      if (nearbyBookings.length >= 2) {
        suggestions.push('Överväg att välja en mindre upptagen tid för snabbare service');
      }

      // Föreslå alternativa tider om det är fullt
      const busyTimes = dayBookings.map(b => b.time);
      const alternativeTimes = this.suggestAlternativeTimes(busyTimes, time);
      
      if (alternativeTimes.length > 0) {
        suggestions.push(`Lediga alternativ: ${alternativeTimes.slice(0, 3).join(', ')}`);
      }

    } catch (error) {
      warn('Failed to validate capacity:', error);
    }

    return { warnings, suggestions };
  }

  /**
   * Hämta företagets arbetstider
   */
  async getBusinessHours(companyId) {
    if (this.businessHoursCache.has(companyId)) {
      return this.businessHoursCache.get(companyId);
    }

    try {
      const companyDoc = await getDoc(doc(db, 'foretagsProfil', companyId));
      
      if (companyDoc.exists()) {
        const companyData = companyDoc.data();
        const businessHours = companyData.businessHours || BOOKING_CONFIG.DEFAULT_BUSINESS_HOURS;
        
        this.businessHoursCache.set(companyId, businessHours);
        return businessHours;
      }
    } catch (error) {
      warn('Failed to get business hours for company:', error);
    }

    return BOOKING_CONFIG.DEFAULT_BUSINESS_HOURS;
  }

  /**
   * Beräkna svenska helgdagar för ett år
   */
  async cacheHolidays(year) {
    if (this.holidayCache.has(year)) {
      return this.holidayCache.get(year);
    }

    const holidays = [];

    // Fasta helgdagar
    SWEDISH_HOLIDAYS.fixed.forEach(holiday => {
      holidays.push({
        date: new Date(year, holiday.month - 1, holiday.day),
        name: holiday.name,
        type: 'fixed'
      });
    });

    // Beräkna påsk
    const easter = this.calculateEaster(year);
    
    // Rörliga helgdagar baserade på påsk
    holidays.push(
      {
        date: new Date(easter.getTime() + (1 * 24 * 60 * 60 * 1000)),
        name: 'Annandag påsk',
        type: 'movable'
      },
      {
        date: new Date(easter.getTime() + (39 * 24 * 60 * 60 * 1000)),
        name: 'Kristi himmelsfärdsdag',
        type: 'movable'
      },
      {
        date: new Date(easter.getTime() + (50 * 24 * 60 * 60 * 1000)),
        name: 'Annandag pingst',
        type: 'movable'
      }
    );

    // Midsommar (första lördagen efter 19 juni)
    const midsummerEve = this.calculateMidsummer(year);
    holidays.push(
      {
        date: midsummerEve,
        name: 'Midsommarafton',
        type: 'movable'
      },
      {
        date: new Date(midsummerEve.getTime() + (24 * 60 * 60 * 1000)),
        name: 'Midsommardagen',
        type: 'movable'
      }
    );

    // Alla helgons dag (första lördagen mellan 31 oktober och 6 november)
    const allSaintsDay = this.calculateAllSaintsDay(year);
    holidays.push({
      date: allSaintsDay,
      name: 'Alla helgons dag',
      type: 'movable'
    });

    this.holidayCache.set(year, holidays);
    return holidays;
  }

  /**
   * Beräkna påskdagen
   */
  calculateEaster(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = Math.floor((h + l - 7 * m + 114) / 31);
    const p = (h + l - 7 * m + 114) % 31;
    
    return new Date(year, n - 1, p + 1);
  }

  /**
   * Beräkna midsommarafton
   */
  calculateMidsummer(year) {
    const june19 = new Date(year, 5, 19); // 19 juni
    const dayOfWeek = june19.getDay();
    const daysToSaturday = (6 - dayOfWeek + 7) % 7;
    return new Date(year, 5, 19 + daysToSaturday);
  }

  /**
   * Beräkna alla helgons dag
   */
  calculateAllSaintsDay(year) {
    const oct31 = new Date(year, 9, 31); // 31 oktober
    const dayOfWeek = oct31.getDay();
    const daysToSaturday = (6 - dayOfWeek + 7) % 7;
    return new Date(year, 9, 31 + daysToSaturday);
  }

  /**
   * Hämta helgdagar för ett år
   */
  async getHolidaysForYear(year) {
    if (!this.holidayCache.has(year)) {
      await this.cacheHolidays(year);
    }
    return this.holidayCache.get(year);
  }

  /**
   * Hämta företagets specifika lediga dagar
   */
  async getCompanySpecificHolidays(companyId, date) {
    try {
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0);

      const q = query(
        collection(db, 'company_holidays'),
        where('companyId', '==', companyId),
        where('date', '>=', startOfMonth),
        where('date', '<=', endOfMonth)
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
      }));
    } catch (error) {
      warn('Failed to get company holidays:', error);
      return [];
    }
  }

  /**
   * Hämta befintliga bokningar för en tjänst på ett datum
   */
  async getExistingBookings(serviceId, date) {
    try {
      const q = query(
        collection(db, 'bookings'),
        where('serviceId', '==', serviceId),
        where('date', '==', date),
        where('status', 'in', ['confirmed', 'pending'])
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => doc.data());
    } catch (error) {
      warn('Failed to get existing bookings:', error);
      return [];
    }
  }

  /**
   * Hämta alla bokningar för ett företag på ett datum
   */
  async getDayBookings(companyId, date) {
    try {
      const q = query(
        collection(db, 'bookings'),
        where('companyId', '==', companyId),
        where('date', '==', date),
        where('status', 'in', ['confirmed', 'pending']),
        orderBy('time')
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => doc.data());
    } catch (error) {
      warn('Failed to get day bookings:', error);
      return [];
    }
  }

  /**
   * Föreslå alternativa tider
   */
  suggestAlternativeTimes(busyTimes, requestedTime) {
    const suggestions = [];
    const requestedMinutes = this.timeToMinutes(requestedTime);
    
    // Generera alla möjliga 30-minuters slots mellan 08:00-17:00
    for (let hour = 8; hour <= 17; hour++) {
      for (let minute of [0, 30]) {
        if (hour === 17 && minute === 30) break; // Sluta på 17:00
        
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        
        if (!busyTimes.includes(timeString)) {
          const timeMinutes = this.timeToMinutes(timeString);
          const timeDiff = Math.abs(timeMinutes - requestedMinutes);
          
          suggestions.push({
            time: timeString,
            difference: timeDiff
          });
        }
      }
    }

    // Sortera efter närhet till begärd tid
    return suggestions
      .sort((a, b) => a.difference - b.difference)
      .slice(0, 5)
      .map(s => s.time);
  }

  /**
   * Hjälpfunktioner
   */
  getDayOfWeek(date) {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return days[date.getDay()];
  }

  getDayName(dayOfWeek) {
    const names = {
      monday: 'måndag',
      tuesday: 'tisdag', 
      wednesday: 'onsdag',
      thursday: 'torsdag',
      friday: 'fredag',
      saturday: 'lördag',
      sunday: 'söndag'
    };
    return names[dayOfWeek];
  }

  timeToMinutes(timeString) {
    const [hour, minute] = timeString.split(':').map(Number);
    return hour * 60 + minute;
  }

  isSameDate(date1, date2) {
    return date1.getDate() === date2.getDate() &&
           date1.getMonth() === date2.getMonth() &&
           date1.getFullYear() === date2.getFullYear();
  }
}

// Singleton instance
export const bookingValidationManager = new BookingValidationManager();

// Export configuration for external use
export { BOOKING_CONFIG, SWEDISH_HOLIDAYS };

// Export functions for direct use
export const validateBooking = async (bookingData) => {
  if (!bookingValidationManager.initialized) {
    await bookingValidationManager.initialize();
  }
  return await bookingValidationManager.validateBooking(bookingData);
};

export const getBusinessHours = async (companyId) => {
  return await bookingValidationManager.getBusinessHours(companyId);
};

export const isHoliday = async (date) => {
  const holidays = await bookingValidationManager.getHolidaysForYear(date.getFullYear());
  return holidays.some(holiday => 
    bookingValidationManager.isSameDate(holiday.date, date)
  );
};

export default bookingValidationManager; 