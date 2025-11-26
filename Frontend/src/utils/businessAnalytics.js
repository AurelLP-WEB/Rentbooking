// 📊 BUSINESS ANALYTICS SYSTEM
// Spåra viktiga business metrics och KPIs för BokaRent

import { analytics, analyticsUtils } from '../firebase';
import { addDoc, collection, query, where, orderBy, limit, getDocs, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';

// Business metrics som vi spårar
const BUSINESS_METRICS = {
  // Konvertering
  FUNNEL_METRICS: {
    PAGE_VIEW: 'page_view',
    SEARCH_PERFORMED: 'search_performed',
    SERVICE_VIEWED: 'service_viewed',
    BOOKING_STARTED: 'booking_started',
    BOOKING_COMPLETED: 'booking_completed',
    PAYMENT_COMPLETED: 'payment_completed'
  },

  // Användarengagemang
  ENGAGEMENT: {
    USER_REGISTERED: 'user_registered',
    PROFILE_COMPLETED: 'profile_completed',
    FIRST_BOOKING: 'first_booking',
    REPEAT_BOOKING: 'repeat_booking',
    REVIEW_SUBMITTED: 'review_submitted',
    REFERRAL_MADE: 'referral_made'
  },

  // Företagsmetriker
  BUSINESS: {
    COMPANY_REGISTERED: 'company_registered',
    SERVICE_PUBLISHED: 'service_published',
    BOOKING_RECEIVED: 'booking_received',
    REVENUE_GENERATED: 'revenue_generated',
    PAYOUT_COMPLETED: 'payout_completed'
  },

  // Platform metrics
  PLATFORM: {
    DAILY_ACTIVE_USERS: 'daily_active_users',
    MONTHLY_ACTIVE_USERS: 'monthly_active_users',
    RETENTION_RATE: 'retention_rate',
    CHURN_RATE: 'churn_rate',
    LIFETIME_VALUE: 'lifetime_value'
  }
};

// KPI Targets
const KPI_TARGETS = {
  // Konvertering
  CONVERSION_RATES: {
    SEARCH_TO_VIEW: 0.25,      // 25% som söker tittar på tjänst
    VIEW_TO_BOOKING: 0.15,     // 15% som tittar bokar
    BOOKING_TO_PAYMENT: 0.85,  // 85% fullbordar betalning
    OVERALL_CONVERSION: 0.03   // 3% total konvertering
  },

  // Engagement
  USER_ENGAGEMENT: {
    DAILY_SESSIONS: 1.5,       // 1.5 sessioner per dag
    SESSION_DURATION: 300,     // 5 minuter genomsnitt
    PAGES_PER_SESSION: 4,      // 4 sidor per session
    BOUNCE_RATE: 0.4           // Under 40% bounce rate
  },

  // Business
  BUSINESS_HEALTH: {
    MONTHLY_REVENUE_GROWTH: 0.15,  // 15% tillväxt per månad
    CUSTOMER_RETENTION: 0.75,      // 75% retention
    AVERAGE_ORDER_VALUE: 500,      // 500 kr AOV
    CUSTOMER_LIFETIME_VALUE: 2000  // 2000 kr CLV
  }
};

class BusinessAnalyticsManager {
  constructor() {
    this.sessionStartTime = Date.now();
    this.currentSession = this.generateSessionId();
    this.pageViews = [];
    this.events = [];
  }

  generateSessionId() {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Spåra användaraktioner
  trackEvent(eventName, properties = {}) {
    const event = {
      eventName,
      properties: {
        ...properties,
        timestamp: new Date().toISOString(),
        sessionId: this.currentSession,
        userId: auth.currentUser?.uid || 'anonymous',
        userType: auth.currentUser?.roll || 'guest',
        platform: 'web',
        userAgent: navigator.userAgent,
        referrer: document.referrer,
        url: window.location.href
      }
    };

    // Skicka till Google Analytics
    if (analytics) {
      analyticsUtils.logEvent(eventName, event.properties);
    }

    // Spara till Firestore för djupare analys
    this.saveEventToFirestore(event);

    // Lägg till i lokal session
    this.events.push(event);

    console.log('📊 Business event tracked:', eventName, properties);
  }

  // Spåra konverteringstratt
  trackFunnelStep(step, additionalProps = {}) {
    const funnelEvent = {
      funnelStep: step,
      timestamp: Date.now(),
      ...additionalProps
    };

    this.trackEvent('funnel_progression', funnelEvent);

    // Beräkna konvertering i realtid
    this.calculateConversionRate(step);
  }

  // Sida-visningar
  trackPageView(pageName, additionalProps = {}) {
    const pageView = {
      page: pageName,
      title: document.title,
      timestamp: Date.now(),
      timeOnPreviousPage: this.getTimeOnCurrentPage(),
      ...additionalProps
    };

    this.pageViews.push(pageView);
    this.trackEvent(BUSINESS_METRICS.FUNNEL_METRICS.PAGE_VIEW, pageView);
  }

  // E-commerce events
  trackPurchase(purchaseData) {
    const {
      transactionId,
      value,
      currency = 'SEK',
      items,
      coupon,
      bookingId
    } = purchaseData;

    // Google Analytics Enhanced E-commerce
    if (analytics) {
      analyticsUtils.logEvent('purchase', {
        transaction_id: transactionId,
        value,
        currency,
        items: items.map(item => ({
          item_id: item.serviceId,
          item_name: item.serviceName,
          item_category: item.category,
          price: item.price,
          quantity: 1
        })),
        coupon
      });
    }

    // Business event
    this.trackEvent(BUSINESS_METRICS.FUNNEL_METRICS.PAYMENT_COMPLETED, {
      transactionId,
      value,
      currency,
      itemCount: items.length,
      bookingId,
      paymentMethod: purchaseData.paymentMethod
    });

    // Uppdatera användarens lifetime value
    this.updateCustomerLifetimeValue(value);
  }

  // Användarregistrering
  trackUserRegistration(userData) {
    this.trackEvent(BUSINESS_METRICS.ENGAGEMENT.USER_REGISTERED, {
      userType: userData.userType,
      registrationMethod: userData.method,
      source: userData.source || 'direct',
      hasReferral: Boolean(userData.referralCode)
    });

    // Sätt användar-properties
    if (analytics) {
      analyticsUtils.setUserProperties({
        user_type: userData.userType,
        registration_date: new Date().toISOString().split('T')[0],
        source: userData.source
      });
    }
  }

  // Företagsrelaterade events
  trackCompanyEvent(eventType, companyData) {
    this.trackEvent(eventType, {
      companyId: companyData.id,
      companyName: companyData.name,
      category: companyData.category,
      city: companyData.city,
      serviceCount: companyData.serviceCount || 0
    });
  }

  // Bokningsrelaterade events
  trackBookingEvent(eventType, bookingData) {
    this.trackEvent(eventType, {
      bookingId: bookingData.id,
      serviceId: bookingData.serviceId,
      serviceName: bookingData.serviceName,
      companyId: bookingData.companyId,
      amount: bookingData.amount,
      category: bookingData.category,
      bookingDate: bookingData.date,
      leadTime: bookingData.leadTime // Dagar mellan bokning och tjänst
    });
  }

  // Beräkna konverteringsrater
  async calculateConversionRate(currentStep) {
    try {
      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      // Hämta dagens events från Firestore
      const eventsQuery = query(
        collection(db, 'analytics_events'),
        where('timestamp', '>=', startOfDay),
        orderBy('timestamp', 'desc'),
        limit(1000)
      );

      const snapshot = await getDocs(eventsQuery);
      const todaysEvents = snapshot.docs.map(doc => doc.data());

      // Beräkna funnel-steg
      const funnelCounts = {
        pageViews: todaysEvents.filter(e => e.eventName === 'page_view').length,
        searches: todaysEvents.filter(e => e.eventName === 'search_performed').length,
        serviceViews: todaysEvents.filter(e => e.eventName === 'service_viewed').length,
        bookingStarts: todaysEvents.filter(e => e.eventName === 'booking_started').length,
        bookingCompletes: todaysEvents.filter(e => e.eventName === 'booking_completed').length,
        payments: todaysEvents.filter(e => e.eventName === 'payment_completed').length
      };

      // Beräkna konverteringsrater
      const conversionRates = {
        searchToView: funnelCounts.serviceViews / Math.max(funnelCounts.searches, 1),
        viewToBooking: funnelCounts.bookingStarts / Math.max(funnelCounts.serviceViews, 1),
        bookingToPayment: funnelCounts.payments / Math.max(funnelCounts.bookingStarts, 1),
        overallConversion: funnelCounts.payments / Math.max(funnelCounts.pageViews, 1)
      };

      console.log('📊 Dagens konverteringsrater:', conversionRates);
      return conversionRates;

    } catch (error) {
      console.error('Error calculating conversion rates:', error);
      return null;
    }
  }

  // Spara event till Firestore
  async saveEventToFirestore(event) {
    try {
      await addDoc(collection(db, 'analytics_events'), {
        ...event,
        serverTimestamp: serverTimestamp()
      });
    } catch (error) {
      console.error('Error saving analytics event:', error);
    }
  }

  // Uppdatera Customer Lifetime Value
  async updateCustomerLifetimeValue(purchaseValue) {
    if (!auth.currentUser) return;

    try {
      const userId = auth.currentUser.uid;
      
      // Hämta användarens tidigare köp
      const purchasesQuery = query(
        collection(db, 'analytics_events'),
        where('properties.userId', '==', userId),
        where('eventName', '==', 'payment_completed')
      );

      const snapshot = await getDocs(purchasesQuery);
      const purchases = snapshot.docs.map(doc => doc.data());

      // Beräkna total CLV
      const totalValue = purchases.reduce((sum, purchase) => {
        return sum + (purchase.properties.value || 0);
      }, 0);

      // Uppdatera användarens CLV
      if (analytics) {
        analyticsUtils.setUserProperties({
          customer_lifetime_value: totalValue,
          total_purchases: purchases.length,
          last_purchase_date: new Date().toISOString().split('T')[0]
        });
      }

    } catch (error) {
      console.error('Error updating CLV:', error);
    }
  }

  // Dashboard data för admin
  async getDashboardMetrics(timeframe = '7d') {
    try {
      const endDate = new Date();
      const startDate = new Date();
      
      // Sätt tidsram
      switch (timeframe) {
        case '1d':
          startDate.setDate(startDate.getDate() - 1);
          break;
        case '7d':
          startDate.setDate(startDate.getDate() - 7);
          break;
        case '30d':
          startDate.setDate(startDate.getDate() - 30);
          break;
        case '90d':
          startDate.setDate(startDate.getDate() - 90);
          break;
      }

      // Hämta events
      const eventsQuery = query(
        collection(db, 'analytics_events'),
        where('serverTimestamp', '>=', startDate),
        where('serverTimestamp', '<=', endDate),
        orderBy('serverTimestamp', 'desc')
      );

      const snapshot = await getDocs(eventsQuery);
      const events = snapshot.docs.map(doc => doc.data());

      // Aggregera metrics
      return this.aggregateMetrics(events, timeframe);

    } catch (error) {
      console.error('Error fetching dashboard metrics:', error);
      return null;
    }
  }

  // Aggregera metrics för dashboard
  aggregateMetrics(events, timeframe) {
    const metrics = {
      overview: {
        totalEvents: events.length,
        uniqueUsers: new Set(events.map(e => e.properties.userId)).size,
        totalRevenue: 0,
        avgSessionDuration: 0
      },
      conversions: {
        pageViews: 0,
        serviceViews: 0,
        bookingStarts: 0,
        completedBookings: 0,
        conversionRate: 0
      },
      engagement: {
        bounceRate: 0,
        pagesPerSession: 0,
        avgTimeOnPage: 0,
        returnVisitors: 0
      },
      business: {
        newCustomers: 0,
        repeatCustomers: 0,
        averageOrderValue: 0,
        topServices: []
      }
    };

    // Räkna events per typ
    events.forEach(event => {
      const eventName = event.eventName;
      const properties = event.properties || {};

      switch (eventName) {
        case 'page_view':
          metrics.conversions.pageViews++;
          break;
        case 'service_viewed':
          metrics.conversions.serviceViews++;
          break;
        case 'booking_started':
          metrics.conversions.bookingStarts++;
          break;
        case 'booking_completed':
          metrics.conversions.completedBookings++;
          break;
        case 'payment_completed':
          metrics.overview.totalRevenue += properties.value || 0;
          break;
        case 'user_registered':
          if (properties.userType === 'customer') {
            metrics.business.newCustomers++;
          }
          break;
      }
    });

    // Beräkna derived metrics
    metrics.conversions.conversionRate = 
      metrics.conversions.completedBookings / Math.max(metrics.conversions.pageViews, 1);
    
    metrics.business.averageOrderValue = 
      metrics.overview.totalRevenue / Math.max(metrics.conversions.completedBookings, 1);

    return metrics;
  }

  // Hjälpfunktioner
  getTimeOnCurrentPage() {
    if (this.pageViews.length === 0) return 0;
    const lastPageView = this.pageViews[this.pageViews.length - 1];
    return Date.now() - lastPageView.timestamp;
  }

  getSessionDuration() {
    return Date.now() - this.sessionStartTime;
  }

  // Real-time metrics för development
  getRealtimeStats() {
    return {
      sessionId: this.currentSession,
      sessionDuration: this.getSessionDuration(),
      pageViews: this.pageViews.length,
      events: this.events.length,
      currentPage: window.location.pathname
    };
  }
}

// Singleton instance
const businessAnalytics = new BusinessAnalyticsManager();

// Convenience functions
export const trackEvent = (eventName, properties) => {
  businessAnalytics.trackEvent(eventName, properties);
};

export const trackPageView = (pageName, properties) => {
  businessAnalytics.trackPageView(pageName, properties);
};

export const trackPurchase = (purchaseData) => {
  businessAnalytics.trackPurchase(purchaseData);
};

export const trackUserRegistration = (userData) => {
  businessAnalytics.trackUserRegistration(userData);
};

export const trackFunnelStep = (step, properties) => {
  businessAnalytics.trackFunnelStep(step, properties);
};

// Export constants
export { BUSINESS_METRICS, KPI_TARGETS };

// Default export
export default businessAnalytics; 