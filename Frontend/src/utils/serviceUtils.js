import { query, collection, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { debug, warn, error } from './logger';

/**
 * Kontrollerar om en tjänst har förfallit (datum passerat)
 */
export const isServiceExpired = (service) => {
  if (!service?.datum) {
    debug('serviceUtils', 'Service has no datum', { id: service?.id, huvudtjanst: service?.huvudtjanst });
    return false;
  }
  
  try {
    // Hantera olika datumformat
    let serviceDate;
    if (service.datum.seconds) {
      // Firestore Timestamp
      serviceDate = new Date(service.datum.seconds * 1000);
      debug('serviceUtils', 'Firestore Timestamp detected', { seconds: service.datum.seconds, convertedDate: serviceDate });
    } else if (service.datum instanceof Date) {
      serviceDate = service.datum;
      debug('serviceUtils', 'Date object detected', { serviceDate });
    } else if (typeof service.datum === 'string') {
      serviceDate = new Date(service.datum);
      debug('serviceUtils', 'String date detected', { original: service.datum, converted: serviceDate });
    } else {
      warn('serviceUtils', 'Unknown date format', { type: typeof service.datum, value: service.datum });
      return false;
    }
    
    const now = new Date();
    
    // Skapa fullständig datetime för tjänsten om tid finns
    let serviceDateTime;
    if (service.tid) {
      // Kombinera datum och tid
      const serviceDateStr = serviceDate.getFullYear() + '-' + 
                             String(serviceDate.getMonth() + 1).padStart(2, '0') + '-' + 
                             String(serviceDate.getDate()).padStart(2, '0');
      serviceDateTime = new Date(`${serviceDateStr}T${service.tid}:00`);
   } else {
  // Dacă nu există oră, serviciul rămâne valabil
  return false;
}


    
    const isExpired = serviceDateTime < now;
    
    // console.log(`🔍 Service "${service.huvudtjanst || service.id}" expiry check:
    //   Service date: ${serviceDate.toISOString().split('T')[0]}
    //   Service time: ${service.tid || 'No time specified'}
    //   Service datetime: ${serviceDateTime.toLocaleString('sv-SE')}
    //   Now: ${now.toLocaleString('sv-SE')}
    //   Is expired: ${isExpired}`);
    
    return isExpired;
  } catch (error) {
    // console.error('Error checking service expiry:', error);
    return false;
  }
};

/**
 * Kontrollerar om en tjänst är bokad och betald
 */
export const isServiceBooked = async (serviceId, serviceDate, serviceTime) => {
  if (!serviceId || !serviceDate || !serviceTime) return false;
  
  try {
    // Formatera datum för jämförelse
    let formattedDate;
    if (serviceDate.seconds) {
      formattedDate = new Date(serviceDate.seconds * 1000).toISOString().split('T')[0];
    } else if (serviceDate instanceof Date) {
      formattedDate = serviceDate.toISOString().split('T')[0];
    } else if (typeof serviceDate === 'string') {
      formattedDate = serviceDate;
    } else {
      return false;
    }
    
    return new Promise((resolve) => {
      const q = query(
        collection(db, 'bookings'),
        where('items.serviceId', '==', serviceId),
        where('betalningsstatus', '==', 'Betald'),
        where('status', '!=', 'Avbokad')
      );
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const isBooked = snapshot.docs.some(doc => {
          const booking = doc.data();
          return booking.items?.some(item => 
            item.serviceId === serviceId &&
            item.valdTid?.datum === formattedDate &&
            item.valdTid?.tid === serviceTime
          );
        });
        
        unsubscribe();
        resolve(isBooked);
      });
    });
  } catch (error) {
    // console.error('Error checking service booking:', error);
    return false;
  }
};

/**
 * Filtrerar tjänster för kunder - tar bort förfallna och bokade tjänster
 */
export const filterServicesForCustomers = async (services) => {
    // console.log("🟡 DEBUG: services before filtering", services);

  if (!Array.isArray(services)) return [];
  
  debug('serviceUtils', 'filterServicesForCustomers processing', { servicesCount: services.length });
  
  const filteredServices = [];
  let expiredCount = 0;
  let bookedCount = 0;
  
  for (const service of services) {
    // Skippa förfallna tjänster
    if (isServiceExpired(service)) {
      expiredCount++;
      debug('serviceUtils', 'Skipping expired service for customer', { service: service.huvudtjanst, datum: service.datum });
      continue;
    }
    
    // Kontrollera om tjänsten är bokad
    const isBooked = await isServiceBooked(service.id, service.datum, service.tid);
    if (isBooked) {
      bookedCount++;
      debug('serviceUtils', 'Skipping booked service for customer', { service: service.huvudtjanst });
      continue;
    }
    
          debug('serviceUtils', 'Service available for customer', { service: service.huvudtjanst });
    filteredServices.push(service);
  }
  
  debug('serviceUtils', 'filterServicesForCustomers result', { 
    availableServices: filteredServices.length, 
    expiredCount, 
    bookedCount 
  });
  return filteredServices;
};

/**
 * Filtrerar tjänster för företag - markerar bokade tjänster
 */
export const filterServicesForCompany = async (services) => {
  if (!Array.isArray(services)) return [];
  
  debug('serviceUtils', 'filterServicesForCompany processing', { servicesCount: services.length });
  
  const enrichedServices = [];
  let expiredCount = 0;
  
  for (const service of services) {
    // Skippa förfallna tjänster för företag också
    if (isServiceExpired(service)) {
      expiredCount++;
      debug('serviceUtils', 'Skipping expired service', { service: service.huvudtjanst, datum: service.datum });
      continue;
    }
    
    // Kontrollera om tjänsten är bokad
    const isBooked = await isServiceBooked(service.id, service.datum, service.tid);
    
    enrichedServices.push({
      ...service,
      isBooked,
      displayColor: isBooked ? '#dc2626' : service.color, // Röd om bokad
      status: isBooked ? 'bokad' : 'tillgänglig'
    });
  }
  
  debug('serviceUtils', 'filterServicesForCompany result', { 
    activeServices: enrichedServices.length, 
    expiredFiltered: expiredCount 
  });
  return enrichedServices;
};

/**
 * Hämtar bokningsstatus för en specifik tjänst
 */
export const getServiceBookingStatus = (serviceId, serviceDate, serviceTime, callback) => {
  if (!serviceId || !serviceDate || !serviceTime) {
    callback(false);
    return () => {};
  }
  
  try {
    // Formatera datum
    let formattedDate;
    if (serviceDate.seconds) {
      formattedDate = new Date(serviceDate.seconds * 1000).toISOString().split('T')[0];
    } else if (serviceDate instanceof Date) {
      formattedDate = serviceDate.toISOString().split('T')[0];
    } else if (typeof serviceDate === 'string') {
      formattedDate = serviceDate;
    } else {
      callback(false);
      return () => {};
    }
    
    const q = query(
      collection(db, 'bookings'),
      where('betalningsstatus', '==', 'Betald'),
      where('status', '!=', 'Avbokad')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const isBooked = snapshot.docs.some(doc => {
        const booking = doc.data();
        return booking.items?.some(item => 
          item.serviceId === serviceId &&
          item.valdTid?.datum === formattedDate &&
          item.valdTid?.tid === serviceTime
        );
      });
      
      callback(isBooked);
    });
    
    return unsubscribe;
  } catch (error) {
    // console.error('Error getting service booking status:', error);
    callback(false);
    return () => {};
  }
};

/**
 * Utility för att formatera datum konsekvent
 */
export const formatServiceDate = (date) => {
  if (!date) return null;
  
  try {
    if (date.seconds) {
      return new Date(date.seconds * 1000).toISOString().split('T')[0];
    } else if (date instanceof Date) {
      return date.toISOString().split('T')[0];
    } else if (typeof date === 'string') {
      return date;
    }
    return null;
  } catch (error) {
    error('serviceUtils', 'Error formatting service date', { error });
    return null;
  }
}; 

/**
 * Kontrollerar om en kalenderhändelse har förfallit (datum passerat)
 */
export const isEventExpired = (event) => {
  if (!event?.start) {
    debug('serviceUtils', 'Event has no start time', { eventId: event?.id });
    return false;
  }
  
  try {
    const eventDateTime = new Date(event.start);
    const now = new Date();
    
    // Jämför fullständig datetime (datum + tid)
    const isExpired = eventDateTime < now;
    
    // console.log(`🔍 Event "${event.title || event.id}" expiry check:
    //   Event datetime: ${eventDateTime.toLocaleString('sv-SE')}
    //   Now: ${now.toLocaleString('sv-SE')}
    //   Event start: ${event.start}
    //   Is expired: ${isExpired}`);
    
    return isExpired;
  } catch (error) {
    // console.error('Error checking event expiry:', error);
    return false;
  }
};

/**
 * Filtrerar kalenderhändelser för kunder - tar bort förfallna events
 */
export const filterEventsForCustomers = (events) => {
    // console.log("🟡 DEBUG: events before filtering", events);

  if (!Array.isArray(events)) return [];
  
  debug('serviceUtils', 'filterEventsForCustomers processing', { eventsCount: events.length });
  
  const filteredEvents = [];
  let expiredCount = 0;
  
  for (const event of events) {
    // Skippa förfallna händelser
    if (isEventExpired(event)) {
      expiredCount++;
      debug('serviceUtils', 'Skipping expired event for customer', { title: event.title, start: event.start });
      continue;
    }
    
          debug('serviceUtils', 'Event available for customer', { title: event.title, start: event.start });
    filteredEvents.push(event);
  }
  
  debug('serviceUtils', 'filterEventsForCustomers result', { 
    availableEvents: filteredEvents.length, 
    expiredCount 
  });
  return filteredEvents;
}; 