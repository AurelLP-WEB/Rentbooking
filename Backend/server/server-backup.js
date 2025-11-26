require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const admin = require("firebase-admin");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const nodemailer = require("nodemailer");
const compression = require("compression");

const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// Compression
app.use(compression());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    error: "Too many requests, please try again later"
  }
});
app.use(limiter);

// Payment endpoint rate limiting
const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    error: "Too many payment attempts"
  }
});

// Initialize Firebase Admin
let serviceAccount;
try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  } else {
    serviceAccount = require("./serviceAccountKey.json");
  }
  
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: `https://${process.env.FIREBASE_PROJECT_ID}-default-rtdb.firebaseio.com/`,
  });
} catch (error) {
  console.error("Firebase initialization error:", error);
  process.exit(1);
}

const db = admin.firestore();

// Email transporter setup
const emailTransporter = nodemailer.createTransporter({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD
  }
});

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = process.env.NODE_ENV === "production"
      ? ["https://bokarent.se", "https://www.bokarent.se"]
      : ["http://localhost:3000", "http://localhost:3001"];
    
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));

// Body parsing middleware
app.use('/api/webhooks/stripe', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Enhanced request logging
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  const userAgent = req.get('User-Agent') || 'Unknown';
  const ip = req.ip || req.connection.remoteAddress;
  
  console.log(`[${timestamp}] ${req.method} ${req.path} - IP: ${ip} - UA: ${userAgent}`);
  next();
});

// Enhanced authentication middleware
const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: "No valid authorization header provided",
        code: "AUTH_MISSING_TOKEN"
      });
    }

    const token = authHeader.split('Bearer ')[1];
    const decodedToken = await admin.auth().verifyIdToken(token);
    
    // Get user data from Firestore
    const userDoc = await db.collection('users').doc(decodedToken.uid).get();
    
    if (!userDoc.exists) {
      return res.status(401).json({
        success: false,
        error: "User not found",
        code: "AUTH_USER_NOT_FOUND"
      });
    }

    const userData = userDoc.data();
    
    // Check if user is active
    if (userData.suspended) {
      return res.status(403).json({
        success: false,
        error: "Account suspended",
        code: "AUTH_ACCOUNT_SUSPENDED"
      });
    }

    req.user = {
      ...decodedToken,
      ...userData
    };
    
    next();
  } catch (error) {
    console.error("Authentication error:", error);
    
    if (error.code === 'auth/id-token-expired') {
      return res.status(401).json({
        success: false,
        error: "Token expired",
        code: "AUTH_TOKEN_EXPIRED"
      });
    }
    
    res.status(401).json({
      success: false,
      error: "Invalid token",
      code: "AUTH_INVALID_TOKEN"
    });
  }
};

// Admin authorization middleware
const requireAdmin = (req, res, next) => {
  if (req.user.roll !== 'admin' && req.user.roll !== 'super-admin') {
    return res.status(403).json({
      success: false,
      error: "Admin access required",
      code: "AUTH_INSUFFICIENT_PERMISSIONS"
    });
  }
  next();
};

// Company owner authorization middleware
const requireCompanyOwner = async (req, res, next) => {
  try {
    const { companyId } = req.params;
    
    if (req.user.roll === 'admin' || req.user.roll === 'super-admin') {
      return next();
    }
    
    if (req.user.roll !== 'foretag') {
      return res.status(403).json({
        success: false,
        error: "Company access required",
        code: "AUTH_NOT_COMPANY"
      });
    }
    
    if (req.user.uid !== companyId) {
      return res.status(403).json({
        success: false,
        error: "Access denied",
        code: "AUTH_NOT_OWNER"
      });
    }
    
    next();
  } catch (error) {
    console.error("Company authorization error:", error);
    res.status(500).json({
      success: false,
      error: "Authorization check failed"
    });
  }
};

// 📅 ENHANCED: Comprehensive booking validation middleware
const validateBooking = async (req, res, next) => {
  try {
    const { serviceId, date, time, duration, companyId } = req.body;
    const customerId = req.user?.uid;
    
    // Basic validation
    if (!serviceId || typeof serviceId !== 'string') {
      return res.status(400).json({
        success: false,
        error: "Valid serviceId is required",
        code: "VALIDATION_INVALID_SERVICE_ID"
      });
    }
    
    if (!date || isNaN(new Date(date).getTime())) {
      return res.status(400).json({
        success: false,
        error: "Valid date is required", 
        code: "VALIDATION_INVALID_DATE"
      });
    }
    
    if (!time || typeof time !== 'string') {
      return res.status(400).json({
        success: false,
        error: "Valid time is required",
        code: "VALIDATION_INVALID_TIME"
      });
    }

    // Enhanced validation using validation utility
    const bookingData = {
      serviceId,
      companyId,
      date,
      time,
      duration: duration || 60,
      customerId
    };

    // Import validation utility (would be properly imported at top in real implementation)
    // For now we'll do comprehensive server-side validation
    
    // 1. Check if date is in the future with minimum advance time
    const bookingDateTime = new Date(`${date}T${time}:00`);
    const minAdvanceTime = new Date(Date.now() + (2 * 60 * 60 * 1000)); // 2 hours
    
    if (bookingDateTime < minAdvanceTime) {
      return res.status(400).json({
        success: false,
        error: "Booking must be at least 2 hours in advance",
        code: "VALIDATION_INSUFFICIENT_ADVANCE_TIME"
      });
    }

    // 2. Check maximum advance booking (90 days)
    const maxAdvanceTime = new Date(Date.now() + (90 * 24 * 60 * 60 * 1000));
    if (bookingDateTime > maxAdvanceTime) {
      return res.status(400).json({
        success: false,
        error: "Booking cannot be more than 90 days in advance",
        code: "VALIDATION_TOO_FAR_IN_ADVANCE"
      });
    }

    // 3. Check business hours (basic weekday validation)
    const dayOfWeek = bookingDateTime.getDay();
    const hour = bookingDateTime.getHours();
    
    if (dayOfWeek === 0) { // Sunday
      return res.status(400).json({
        success: false,
        error: "Bookings not available on Sundays",
        code: "VALIDATION_SUNDAY_CLOSED"
      });
    }
    
    if (hour < 8 || hour > 17) {
      return res.status(400).json({
        success: false,
        error: "Bookings only available between 08:00-17:00",
        code: "VALIDATION_OUTSIDE_BUSINESS_HOURS"
      });
    }

    // 4. Check for Swedish holidays (basic check)
    const month = bookingDateTime.getMonth() + 1;
    const day = bookingDateTime.getDate();
    
    const holidays = [
      { month: 1, day: 1 }, // New Year
      { month: 1, day: 6 }, // Epiphany
      { month: 5, day: 1 }, // May Day
      { month: 6, day: 6 }, // National Day
      { month: 12, day: 24 }, // Christmas Eve
      { month: 12, day: 25 }, // Christmas Day
      { month: 12, day: 26 }, // Boxing Day
      { month: 12, day: 31 }  // New Year's Eve
    ];

    const isHoliday = holidays.some(h => h.month === month && h.day === day);
    if (isHoliday) {
      return res.status(400).json({
        success: false,
        error: "Bookings not available on holidays",
        code: "VALIDATION_HOLIDAY_RESTRICTION"
      });
    }

    // Store validation results for use in route handler
    req.validationResults = {
      isValid: true,
      bookingData,
      warnings: []
    };

    next();
  } catch (error) {
    console.error('Booking validation error:', error);
    return res.status(500).json({
      success: false,
      error: "Validation failed due to server error",
      code: "VALIDATION_SERVER_ERROR"
    });
  }
};

// Health check with enhanced info
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "BokaRent API är igång!",
    version: "2.0.0",
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    endpoints: {
      bookings: "/api/bookings",
      payments: "/api/payments",
      admin: "/api/admin",
      webhooks: "/api/webhooks"
    }
  });
});

// Enhanced API Routes

// 📅 BOKNINGAR
app.post("/api/bookings", authenticateUser, validateBooking, async (req, res) => {
  try {
    const { serviceId, date, time, notes, participants = 1 } = req.body;
    const customerId = req.user.uid;

    // Check if service exists and is active
    const serviceDoc = await db.collection('foretagTjanster').doc(serviceId).get();
    
    if (!serviceDoc.exists) {
      return res.status(404).json({
        success: false,
        error: "Service not found",
        code: "SERVICE_NOT_FOUND"
      });
    }
    
    const serviceData = serviceDoc.data();
    
    if (!serviceData.active) {
      return res.status(400).json({
        success: false,
        error: "Service is not available",
        code: "SERVICE_INACTIVE"
      });
    }

    // Check availability
    const bookingDate = new Date(date);
    const existingBookingsQuery = await db.collection('bookings')
      .where('serviceId', '==', serviceId)
      .where('date', '==', admin.firestore.Timestamp.fromDate(bookingDate))
      .where('time', '==', time)
      .where('status', 'in', ['pending', 'confirmed'])
      .get();

    if (!existingBookingsQuery.empty) {
      return res.status(409).json({
        success: false,
        error: "Time slot already booked",
        code: "BOOKING_CONFLICT"
      });
    }

    // Create booking
    const bookingData = {
      customerId,
      serviceId,
      companyId: serviceData.companyId,
      date: admin.firestore.Timestamp.fromDate(bookingDate),
      time,
      notes: notes || "",
      participants: Math.max(1, parseInt(participants)),
      status: "pending",
      paymentStatus: "pending",
      totalAmount: serviceData.price * participants,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    const bookingRef = await db.collection("bookings").add(bookingData);

    // Send notification to company (only if enabled)
    const shouldNotify = await shouldSendNotification(serviceData.companyId, 'new_booking');
    if (shouldNotify) {
      await db.collection('notifications').add({
        userId: serviceData.companyId,
        type: 'new_booking',
        title: 'Ny bokning mottagen',
        message: `En ny bokning har skapats för ${serviceData.name}`,
        bookingId: bookingRef.id,
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }

    res.status(201).json({
      success: true,
      data: { 
        bookingId: bookingRef.id,
        amount: bookingData.totalAmount
      },
      message: "Bokning skapad framgångsrikt",
    });
  } catch (error) {
    console.error("Booking creation error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to create booking",
      code: "BOOKING_CREATION_FAILED"
    });
  }
});

// Get user bookings
app.get("/api/bookings", authenticateUser, async (req, res) => {
  try {
    const { status, limit = 20, offset = 0 } = req.query;
    const userId = req.user.uid;
    
    let query = db.collection('bookings');
    
    // Filter by user role
    if (req.user.roll === 'kund') {
      query = query.where('customerId', '==', userId);
    } else if (req.user.roll === 'foretag') {
      query = query.where('companyId', '==', userId);
    } else if (req.user.roll !== 'admin') {
      return res.status(403).json({
        success: false,
        error: "Access denied"
      });
    }
    
    // Apply status filter
    if (status && ['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) {
      query = query.where('status', '==', status);
    }
    
    // Apply pagination
    query = query.orderBy('createdAt', 'desc')
                 .limit(parseInt(limit))
                 .offset(parseInt(offset));
    
    const snapshot = await query.get();
    const bookings = [];
    
    // ✅ OPTIMERING: Hämta alla unika service IDs först
    const uniqueServiceIds = [...new Set(
      snapshot.docs
        .map(doc => doc.data().serviceId)
        .filter(id => id) // Filtrera bort null/undefined
    )];
    
    // ✅ Batch hämta alla tjänster med en enda query istället för N+1 queries
    const servicesMap = new Map();
    if (uniqueServiceIds.length > 0) {
      // Firestore in-queries är begränsade till 10 element, så dela upp om nödvändigt
      const batchSize = 10;
      for (let i = 0; i < uniqueServiceIds.length; i += batchSize) {
        const batch = uniqueServiceIds.slice(i, i + batchSize);
        const servicesSnapshot = await db.collection('services')
          .where(admin.firestore.FieldPath.documentId(), 'in', batch)
          .get();
        
        servicesSnapshot.docs.forEach(doc => {
          servicesMap.set(doc.id, doc.data());
        });
      }
    }
    
    // ✅ Bygg resultatet med cachad tjänstedata
    for (const doc of snapshot.docs) {
      const bookingData = doc.data();
      const serviceData = servicesMap.get(bookingData.serviceId) || null;
      
      bookings.push({
        id: doc.id,
        ...bookingData,
        date: bookingData.date.toDate().toISOString(),
        createdAt: bookingData.createdAt.toDate().toISOString(),
        updatedAt: bookingData.updatedAt.toDate().toISOString(),
        service: serviceData ? {
          name: serviceData.name,
          description: serviceData.description,
          price: serviceData.price
        } : null
      });
    }
    
    res.json({
      success: true,
      data: bookings,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: snapshot.size
      }
    });
  } catch (error) {
    console.error("Get bookings error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch bookings"
    });
  }
});

// Update booking status
app.put("/api/bookings/:bookingId", authenticateUser, async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { status, notes } = req.body;
    
    if (!['confirmed', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: "Invalid status"
      });
    }
    
    const bookingDoc = await db.collection('bookings').doc(bookingId).get();
    
    if (!bookingDoc.exists) {
      return res.status(404).json({
        success: false,
        error: "Booking not found"
      });
    }
    
    const bookingData = bookingDoc.data();
    
    // Check permissions
    const isOwner = bookingData.customerId === req.user.uid;
    const isCompany = bookingData.companyId === req.user.uid;
    const isAdmin = ['admin', 'super-admin'].includes(req.user.roll);
    
    if (!isOwner && !isCompany && !isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Access denied"
      });
    }
    
    // Business rules
    if (status === 'cancelled' && bookingData.status === 'completed') {
      return res.status(400).json({
        success: false,
        error: "Cannot cancel completed booking"
      });
    }
    
    const updateData = {
      status,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };
    
    if (notes) {
      updateData.notes = notes;
    }
    
    if (status === 'cancelled') {
      updateData.cancelledAt = admin.firestore.FieldValue.serverTimestamp();
      updateData.cancelledBy = req.user.uid;
    }
    
    await db.collection('bookings').doc(bookingId).update(updateData);
    
    res.json({
      success: true,
      message: `Booking ${status} successfully`
    });
  } catch (error) {
    console.error("Update booking error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to update booking"
    });
  }
});

// 💳 ENHANCED STRIPE PAYMENTS
app.post("/api/payments/create-intent", paymentLimiter, authenticateUser, async (req, res) => {
  try {
    const { bookingId } = req.body;
    const customerId = req.user.uid;

    // Validate booking
    const bookingDoc = await db.collection("bookings").doc(bookingId).get();

    if (!bookingDoc.exists) {
      return res.status(404).json({
        success: false,
        error: "Booking not found",
        code: "BOOKING_NOT_FOUND"
      });
    }
    
    const bookingData = bookingDoc.data();
    
    if (bookingData.customerId !== customerId) {
      return res.status(403).json({
        success: false,
        error: "Access denied",
        code: "BOOKING_ACCESS_DENIED"
      });
    }
    
    if (bookingData.paymentStatus === 'paid') {
      return res.status(400).json({
        success: false,
        error: "Booking already paid",
        code: "BOOKING_ALREADY_PAID"
      });
    }

    // Get or create Stripe customer
    let stripeCustomerId;
    const userDoc = await db.collection('users').doc(customerId).get();
    const userData = userDoc.data();
    
    if (userData.stripeCustomerId) {
      stripeCustomerId = userData.stripeCustomerId;
    } else {
      const customer = await stripe.customers.create({
        email: userData.email,
        name: userData.displayName,
        metadata: {
          firebaseUid: customerId
        }
      });
      
      stripeCustomerId = customer.id;
      
      // Save Stripe customer ID
      await db.collection('users').doc(customerId).update({
        stripeCustomerId
      });
    }

    // Create Payment Intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(bookingData.totalAmount * 100), // Stripe uses öre
      currency: "sek",
      customer: stripeCustomerId,
      metadata: {
        bookingId,
        customerId,
        serviceId: bookingData.serviceId,
        companyId: bookingData.companyId
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Store payment intent in database
    await db.collection('payments').add({
      paymentIntentId: paymentIntent.id,
      bookingId,
      customerId,
      companyId: bookingData.companyId,
      amount: bookingData.totalAmount,
      currency: 'SEK',
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        amount: bookingData.totalAmount
      },
    });
  } catch (error) {
    console.error("Payment intent creation error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to create payment intent",
      code: "PAYMENT_INTENT_FAILED"
    });
  }
});

// 💳 STRIPE CHECKOUT SESSION WITH CONNECT
app.post("/api/payments/create-checkout-session", paymentLimiter, authenticateUser, async (req, res) => {
  try {
    const { amount, stripeAccountId, platformFeeAmount, currency = 'sek', metadata = {} } = req.body;
    
    // Validate required parameters
    if (!amount || !stripeAccountId || !platformFeeAmount) {
      return res.status(400).json({
        success: false,
        error: "amount, stripeAccountId och platformFeeAmount krävs",
        code: "MISSING_REQUIRED_PARAMS"
      });
    }
    
    // Validate amount
    if (amount < 100 || amount > 100000) {
      return res.status(400).json({
        success: false,
        error: "Ogiltigt belopp (100-100000 öre)",
        code: "INVALID_AMOUNT"
      });
    }
    
    // Create PaymentIntent with Stripe Connect
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount),
      currency,
      application_fee_amount: Math.round(platformFeeAmount),
      transfer_data: {
        destination: stripeAccountId
      },
      metadata: {
        ...metadata,
        customerId: req.user.uid,
        createdVia: 'express_api'
      }
    });
    
    // Store payment intent in database for tracking
    await db.collection('payments').add({
      paymentIntentId: paymentIntent.id,
      customerId: req.user.uid,
      amount: amount / 100, // Convert back to SEK
      currency: currency.toUpperCase(),
      stripeAccountId,
      platformFeeAmount: platformFeeAmount / 100,
      status: 'pending',
      type: 'stripe_connect',
      metadata,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    res.json({
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        paymentId: paymentIntent.id
      }
    });
  } catch (error) {
    console.error("Checkout session creation error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to create checkout session",
      code: "CHECKOUT_SESSION_FAILED"
    });
  }
});

// 🔔 ENHANCED: Send push notification
const sendPushNotification = async (userId, notification) => {
  try {
    // Hämta användarens FCM token
    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.data();
    
    if (!userData?.fcmToken) {
      console.log('No FCM token found for user:', userId);
      return;
    }

    // Skicka push notification via FCM
    const message = {
      token: userData.fcmToken,
      notification: {
        title: notification.title,
        body: notification.message,
        icon: '/logo192.png'
      },
      data: {
        id: notification.id || Date.now().toString(),
        type: notification.type || 'system',
        bookingId: notification.bookingId || '',
        companyId: notification.companyId || '',
        priority: notification.priority || 'normal',
        clickAction: notification.clickAction || '/'
      },
      webpush: {
        fcmOptions: {
          link: notification.clickAction || '/'
        }
      }
    };

    const response = await admin.messaging().send(message);
    console.log('✅ Push notification sent successfully:', response);
    
    // Logga skickad notifikation
    await db.collection('notification_logs').add({
      userId,
      notificationId: notification.id,
      type: 'push_sent',
      messageId: response,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });

  } catch (error) {
    console.error('❌ Failed to send push notification:', error);
    
    // Logga fel
    await db.collection('notification_logs').add({
      userId,
      notificationId: notification.id,
      type: 'push_failed',
      error: error.message,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
  }
};

// 🔔 ENHANCED STRIPE WEBHOOKS
app.post("/api/webhooks/stripe", async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("Webhook signature verification failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded":
        await handlePaymentSuccess(event.data.object);
        break;

      case "payment_intent.payment_failed":
        await handlePaymentFailure(event.data.object);
        break;
        
      case "payment_intent.canceled":
        await handlePaymentCancellation(event.data.object);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }
  } catch (error) {
    console.error(`Webhook handler error: ${error.message}`);
    return res.status(400).send(`Webhook handler error: ${error.message}`);
  }

  res.json({ received: true });
});

// Webhook handlers
async function handlePaymentSuccess(paymentIntent) {
  const { bookingId, customerId, companyId } = paymentIntent.metadata;
  
  const batch = db.batch();
  
  // Update booking
  const bookingRef = db.collection("bookings").doc(bookingId);
  batch.update(bookingRef, {
    status: "confirmed",
    paymentStatus: "paid",
    paymentIntentId: paymentIntent.id,
    paidAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  
  // Update payment record
  const paymentQuery = await db.collection('payments')
    .where('paymentIntentId', '==', paymentIntent.id)
    .limit(1)
    .get();
    
  if (!paymentQuery.empty) {
    batch.update(paymentQuery.docs[0].ref, {
      status: 'completed',
      completedAt: admin.firestore.FieldValue.serverTimestamp()
    });
  }
  
  // Create notifications
  const customerNotificationId = db.collection('notifications').doc().id;
  const customerNotificationRef = db.collection('notifications').doc(customerNotificationId);
  batch.set(customerNotificationRef, {
    userId: customerId,
    type: 'payment_success',
    title: 'Betalning genomförd',
    message: 'Din betalning har genomförts och bokningen är bekräftad',
    bookingId,
    read: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });
  
  const companyNotificationId = db.collection('notifications').doc().id;
  const companyNotificationRef = db.collection('notifications').doc(companyNotificationId);
  batch.set(companyNotificationRef, {
    userId: companyId,
    type: 'booking_confirmed',
    title: 'Bokning bekräftad',
    message: 'En bokning har bekräftats och betalats',
    bookingId,
    read: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });
  
  await batch.commit();
  
  // 🔔 ENHANCED: Send push notifications
  await Promise.all([
    sendPushNotification(customerId, {
      id: customerNotificationId,
      type: 'payment_success',
      title: '✅ Betalning genomförd',
      message: 'Din betalning har genomförts och bokningen är bekräftad',
      bookingId,
      priority: 'high',
      clickAction: `/booking/${bookingId}`
    }),
    sendPushNotification(companyId, {
      id: companyNotificationId,
      type: 'booking_confirmed',
      title: '📅 Ny bokning bekräftad',
      message: 'En bokning har bekräftats och betalats',
      bookingId,
      priority: 'normal',
      clickAction: `/company/bookings/${bookingId}`
    })
  ]);
  
  console.log(`Payment succeeded for booking: ${bookingId}`);
}

async function handlePaymentFailure(paymentIntent) {
  const { bookingId, customerId } = paymentIntent.metadata;
  
  const notificationRef = await db.collection('notifications').add({
    userId: customerId,
    type: 'payment_failed',
    title: 'Betalning misslyckades',
    message: 'Din betalning kunde inte genomföras. Försök igen.',
    bookingId,
    read: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });
  
  // 🔔 ENHANCED: Send push notification for payment failure
  await sendPushNotification(customerId, {
    id: notificationRef.id,
    type: 'payment_failed',
    title: '❌ Betalning misslyckades',
    message: 'Din betalning kunde inte genomföras. Tryck för att försöka igen.',
    bookingId,
    priority: 'high',
    clickAction: `/booking/${bookingId}/payment`
  });
  
  console.log(`Payment failed for booking: ${bookingId}`);
}

async function handlePaymentCancellation(paymentIntent) {
  const { bookingId } = paymentIntent.metadata;
  
  await db.collection("bookings").doc(bookingId).update({
    paymentStatus: "cancelled",
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  
  console.log(`Payment cancelled for booking: ${bookingId}`);
}

// 📧 ENHANCED EMAIL NOTIFICATIONS
app.post("/api/notifications/send", authenticateUser, async (req, res) => {
  try {
    const { type, recipient, data } = req.body;
    
    if (!type || !recipient) {
      return res.status(400).json({
        success: false,
        error: "Type and recipient are required"
      });
    }
    
    const emailTemplates = {
      booking_confirmation: {
        subject: 'Bokningsbekräftelse - BokaRent',
        template: 'booking-confirmation'
      },
      booking_reminder: {
        subject: 'Påminnelse om din bokning - BokaRent',
        template: 'booking-reminder'
      },
      company_approved: {
        subject: 'Ditt företag har godkänts - BokaRent',
        template: 'company-approved'
      }
    };
    
    const template = emailTemplates[type];
    
    if (!template) {
      return res.status(400).json({
        success: false,
        error: "Invalid notification type"
      });
    }
    
    const mailOptions = {
      from: process.env.EMAIL_FROM || 'noreply@bokarent.se',
      to: recipient,
      subject: template.subject,
      html: generateEmailTemplate(template.template, data)
    };
    
    await emailTransporter.sendMail(mailOptions);
    
    // Log notification
    await db.collection('email-logs').add({
      type,
      recipient,
      status: 'sent',
      sentAt: admin.firestore.FieldValue.serverTimestamp(),
      data
    });
    
    res.json({
      success: true,
      message: "Notification sent successfully"
    });
  } catch (error) {
    console.error("Email notification error:", error);
    
    // Log failed notification
    await db.collection('email-logs').add({
      type: req.body.type,
      recipient: req.body.recipient,
      status: 'failed',
      error: error.message,
      failedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    res.status(500).json({
      success: false,
      error: "Failed to send notification"
    });
  }
});

// 🐛 ERROR REPORTING ENDPOINT
app.post("/api/errors", async (req, res) => {
  try {
    const errorReport = req.body;
    
    // Log error to console for development
    console.error('Frontend Error Report:', errorReport);
    
    // Store error in database for analysis
    const errorLogRef = db.collection('errorLogs').doc();
    await errorLogRef.set({
      ...errorReport,
      serverTimestamp: admin.firestore.FieldValue.serverTimestamp(),
      reportedAt: new Date().toISOString()
    });
    
    res.json({
      success: true,
      message: "Error report logged successfully",
      errorId: errorLogRef.id
    });
  } catch (error) {
    console.error("Error logging error report:", error);
    res.status(500).json({
      success: false,
      error: "Failed to log error report"
    });
  }
});

// Simple email template generator
function generateEmailTemplate(template, data) {
  const templates = {
    'booking-confirmation': `
      <h2>Bokningsbekräftelse</h2>
      <p>Hej ${data.customerName},</p>
      <p>Din bokning har bekräftats!</p>
      <ul>
        <li>Tjänst: ${data.serviceName}</li>
        <li>Datum: ${data.date}</li>
        <li>Tid: ${data.time}</li>
        <li>Pris: ${data.amount} SEK</li>
      </ul>
      <p>Tack för att du använder BokaRent!</p>
    `,
    'booking-reminder': `
      <h2>Påminnelse om din bokning</h2>
      <p>Hej ${data.customerName},</p>
      <p>Detta är en påminnelse om din kommande bokning imorgon:</p>
      <ul>
        <li>Tjänst: ${data.serviceName}</li>
        <li>Datum: ${data.date}</li>
        <li>Tid: ${data.time}</li>
      </ul>
      <p>Vi ser fram emot att träffa dig!</p>
    `,
    'company-approved': `
      <h2>Ditt företag har godkänts!</h2>
      <p>Grattis! Ditt företag har godkänts på BokaRent.</p>
      <p>Du kan nu börja ta emot bokningar från kunder.</p>
      <p>Logga in på din dashboard för att komma igång.</p>
    `
  };
  
  return templates[template] || '<p>Template not found</p>';
}

// 🏢 ENHANCED ADMIN ENDPOINTS
app.post("/api/admin/approve-company", authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { companyId, approved = true } = req.body;
    
    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID is required"
      });
    }
    
    const companyDoc = await db.collection("companies").doc(companyId).get();
    
    if (!companyDoc.exists) {
      return res.status(404).json({
        success: false,
        error: "Company not found"
      });
    }
    
    const updateData = {
      approved,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    
    if (approved) {
      updateData.approvedAt = admin.firestore.FieldValue.serverTimestamp();
      updateData.approvedBy = req.user.uid;
    } else {
      updateData.rejectedAt = admin.firestore.FieldValue.serverTimestamp();
      updateData.rejectedBy = req.user.uid;
    }
    
    await db.collection("companies").doc(companyId).update(updateData);
    
    // Send notification to company
    const companyData = companyDoc.data();
    await db.collection('notifications').add({
      userId: companyId,
      type: approved ? 'company_approved' : 'company_rejected',
      title: approved ? 'Företag godkänt' : 'Företag avvisat',
      message: approved 
        ? 'Ditt företag har godkänts och är nu synligt för kunder'
        : 'Ditt företag har tyvärr inte godkänts',
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    // Send email notification
    if (approved && companyData.email) {
      try {
        await fetch(`${req.protocol}://${req.get('host')}/api/notifications/send`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': req.headers.authorization
          },
          body: JSON.stringify({
            type: 'company_approved',
            recipient: companyData.email,
            data: {
              companyName: companyData.name
            }
          })
        });
      } catch (emailError) {
        console.error('Failed to send approval email:', emailError);
      }
    }

    res.json({
      success: true,
      message: `Company ${approved ? 'approved' : 'rejected'} successfully`,
    });
  } catch (error) {
    console.error("Company approval error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to process company approval",
    });
  }
});

// Ångra godkännande av företag
app.post("/api/admin/revoke-approval", authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { companyId } = req.body;
    
    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID is required"
      });
    }
    
    const companyDoc = await db.collection("users").doc(companyId).get();
    
    if (!companyDoc.exists) {
      return res.status(404).json({
        success: false,
        error: "Company not found"
      });
    }
    
    // Uppdatera företagsstatus
    await db.collection("users").doc(companyId).update({
      godkand: false,
      avslagen: false,
      godkandDatum: null,
      godkandAv: null,
      status: 'pending',
      lastUpdated: admin.firestore.FieldValue.serverTimestamp()
    });
    
    // Skapa notifikation för företaget
    const companyData = companyDoc.data();
    await db.collection('notifications').add({
      userId: companyId,
      type: 'company_approval_revoked',
      title: 'Godkännande återkallat',
      message: 'Ditt företags godkännande har återkallats av administratören. Du kan inte längre erbjuda tjänster till kunder.',
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({
      success: true,
      message: "Company approval revoked successfully",
    });
  } catch (error) {
    console.error("Company approval revocation error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to revoke company approval",
    });
  }
});

// Ångra avslag av företag
app.post("/api/admin/revoke-rejection", authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { companyId } = req.body;
    
    if (!companyId) {
      return res.status(400).json({
        success: false,
        error: "Company ID is required"
      });
    }
    
    const companyDoc = await db.collection("users").doc(companyId).get();
    
    if (!companyDoc.exists) {
      return res.status(404).json({
        success: false,
        error: "Company not found"
      });
    }
    
    // Uppdatera företagsstatus
    await db.collection("users").doc(companyId).update({
      godkand: false,
      avslagen: false,
      avslagDatum: null,
      avslagAv: null,
      avslagAnledning: null,
      status: 'pending',
      lastUpdated: admin.firestore.FieldValue.serverTimestamp()
    });
    
    // Skapa notifikation för företaget
    const companyData = companyDoc.data();
    await db.collection('notifications').add({
      userId: companyId,
      type: 'company_rejection_revoked',
      title: 'Avslag återkallat',
      message: 'Ditt företags avslag har återkallats av administratören. Du kan nu få en ny chans att bli godkänd.',
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({
      success: true,
      message: "Company rejection revoked successfully",
    });
  } catch (error) {
    console.error("Company rejection revocation error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to revoke company rejection",
    });
  }
});

// Enhanced analytics endpoint
app.get("/api/admin/analytics", authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { period = '30d', metrics = 'all' } = req.query;
    
    const now = new Date();
    let startDate;
    
    switch (period) {
      case '7d':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      default:
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }
    
    const [
      companiesSnapshot,
      bookingsSnapshot,
      usersSnapshot,
      recentBookingsSnapshot,
      paymentsSnapshot
    ] = await Promise.all([
      db.collection("companies").get(),
      db.collection("bookings").get(),
      db.collection("users").get(),
      db.collection("bookings")
        .where('createdAt', '>=', admin.firestore.Timestamp.fromDate(startDate))
        .get(),
      db.collection("payments")
        .where('createdAt', '>=', admin.firestore.Timestamp.fromDate(startDate))
        .where('status', '==', 'completed')
        .get()
    ]);
    
    // Calculate revenue
    let totalRevenue = 0;
    paymentsSnapshot.docs.forEach(doc => {
      totalRevenue += doc.data().amount || 0;
    });
    
    // Status counts
    const bookingStatuses = {};
    const companyApprovals = { approved: 0, pending: 0, rejected: 0 };
    
    bookingsSnapshot.docs.forEach(doc => {
      const status = doc.data().status;
      bookingStatuses[status] = (bookingStatuses[status] || 0) + 1;
    });
    
    companiesSnapshot.docs.forEach(doc => {
      const data = doc.data();
      if (data.approved === true) {
        companyApprovals.approved++;
      } else if (data.approved === false) {
        companyApprovals.rejected++;
      } else {
        companyApprovals.pending++;
      }
    });
    
    const stats = {
      overview: {
        totalCompanies: companiesSnapshot.size,
        totalBookings: bookingsSnapshot.size,
        totalUsers: usersSnapshot.size,
        totalRevenue: Math.round(totalRevenue * 100) / 100
      },
      period: {
        recentBookings: recentBookingsSnapshot.size,
        recentRevenue: Math.round(totalRevenue * 100) / 100,
        period: period
      },
      bookings: {
        statusBreakdown: bookingStatuses,
        recentCount: recentBookingsSnapshot.size
      },
      companies: {
        approvalBreakdown: companyApprovals
      },
      growth: {
        // Calculate growth metrics if needed
        bookingsGrowth: calculateGrowthRate(recentBookingsSnapshot.docs, period),
        revenueGrowth: calculateRevenueGrowth(paymentsSnapshot.docs, period)
      }
    };

    res.json({
      success: true,
      data: stats,
      generatedAt: now.toISOString()
    });
  } catch (error) {
    console.error("Analytics error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch analytics",
    });
  }
});

// Helper functions for analytics
function calculateGrowthRate(docs, period) {
  // Simple growth calculation - could be enhanced
  const periodDays = period === '7d' ? 7 : period === '30d' ? 30 : 90;
  const avgPerDay = docs.length / periodDays;
  return Math.round(avgPerDay * 100) / 100;
}

function calculateRevenueGrowth(docs, period) {
  // Group by date and calculate trend
  const daily = {};
  docs.forEach(doc => {
    const date = doc.data().createdAt.toDate().toDateString();
    daily[date] = (daily[date] || 0) + (doc.data().amount || 0);
  });
  
  const values = Object.values(daily);
  if (values.length < 2) return 0;
  
  const recent = values.slice(-7).reduce((a, b) => a + b, 0) / 7;
  const older = values.slice(0, 7).reduce((a, b) => a + b, 0) / 7;
  
  return older > 0 ? Math.round(((recent - older) / older) * 100) : 0;
}

// Helper function to check notification settings
async function shouldSendNotification(userId, notificationType) {
  try {
    const userDoc = await db.collection('users').doc(userId).get();
    if (!userDoc.exists) return true; // Default to true if no settings found
    
    const userData = userDoc.data();
    const notificationSettings = userData.notificationSettings;
    
    // If no settings exist, default to enabled
    if (!notificationSettings) return true;
    
    // Check if notifications are globally disabled
    if (notificationSettings.enabled === false) return false;
    
    // Check specific notification type
    switch (notificationType) {
      case 'new_booking':
        return notificationSettings.newBookings !== false;
      case 'new_message':
        return notificationSettings.newMessages !== false;
      case 'payment_received':
        return notificationSettings.payments !== false;
      case 'new_review':
        return notificationSettings.reviews !== false;
      case 'system_update':
        return notificationSettings.systemUpdates !== false;
      default:
        return true; // Default to enabled for unknown types
    }
  } catch (error) {
    console.error('Error checking notification settings:', error);
    return true; // Default to enabled on error
  }
}

// Helper function to create notifications with settings check
async function createNotification(userId, notificationData) {
  const shouldNotify = await shouldSendNotification(userId, notificationData.type);
  if (shouldNotify) {
    return await db.collection('notifications').add({
      ...notificationData,
      userId,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
  }
  return null; // No notification created
}

// Get all users (admin only)
app.get("/api/admin/users", authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { limit = 50, offset = 0, role, status } = req.query;
    
    let query = db.collection('users');
    
    if (role && ['kund', 'foretag', 'admin'].includes(role)) {
      query = query.where('roll', '==', role);
    }
    
    if (status && ['active', 'suspended'].includes(status)) {
      const isActive = status === 'active';
      query = query.where('suspended', '==', !isActive);
    }
    
    query = query.orderBy('createdAt', 'desc')
                 .limit(parseInt(limit))
                 .offset(parseInt(offset));
    
    const snapshot = await query.get();
    const users = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate()?.toISOString()
    }));
    
    res.json({
      success: true,
      data: users,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: snapshot.size
      }
    });
  } catch (error) {
    console.error("Get users error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch users"
    });
  }
});

// Suspend/unsuspend user
app.put("/api/admin/users/:userId/suspend", authenticateUser, requireAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { suspended, reason } = req.body;
    
    await db.collection('users').doc(userId).update({
      suspended: Boolean(suspended),
      suspendedBy: suspended ? req.user.uid : null,
      suspendedReason: suspended ? reason : null,
      suspendedAt: suspended ? admin.firestore.FieldValue.serverTimestamp() : null,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    res.json({
      success: true,
      message: `User ${suspended ? 'suspended' : 'unsuspended'} successfully`
    });
  } catch (error) {
    console.error("User suspension error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to update user status"
    });
  }
});

// Enhanced error handling middleware
app.use((err, req, res, next) => {
  console.error("Unhandled error:", {
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    timestamp: new Date().toISOString()
  });
  
  // Don't expose internal errors in production
  const message = process.env.NODE_ENV === 'production' 
    ? 'Internal server error' 
    : err.message;
  
  res.status(500).json({
    success: false,
    error: message,
    code: "INTERNAL_SERVER_ERROR"
  });
});

// Enhanced 404 handler
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    error: `Route ${req.method} ${req.originalUrl} not found`,
    code: "ROUTE_NOT_FOUND",
    availableRoutes: {
      health: "GET /",
      bookings: "GET|POST /api/bookings",
      payments: "POST /api/payments/create-intent",
      admin: "GET /api/admin/*"
    }
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
  });
});

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`🚀 BokaRent Server körs på port ${PORT}`);
  console.log(`📅 Environment: ${process.env.NODE_ENV || "development"}`);
  console.log(`🔒 Security: Helmet enabled`);
  console.log(`⚡ Rate limiting: Enabled`);
  console.log(`💳 Stripe: ${process.env.STRIPE_SECRET_KEY ? 'Configured' : 'Not configured'}`);
});

module.exports = app;