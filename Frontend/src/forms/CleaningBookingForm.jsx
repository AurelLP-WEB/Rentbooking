import React, { useState, useEffect } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import CalendarPicker from '../components/CalendarPicker';
import { useToast } from '../context/ToastProvider';
import { User, Mail, Clock, Calendar, AlertCircle, Phone, MapPin } from 'lucide-react';

// Validation schema
const validationSchema = Yup.object({
  date: Yup.date()
    .required('Välj ett datum')
    .min(new Date(), 'Datum måste vara i framtiden'),
  time: Yup.string()
    .required('Välj en tid')
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Ogiltig tid'),
  name: Yup.string()
    .min(2, 'Namnet måste vara minst 2 tecken')
    .max(50, 'Namnet får inte vara längre än 50 tecken')
    .required('Ange ditt namn'),
  email: Yup.string()
    .email('Ange en giltig e-postadress')
    .required('Ange din e-postadress'),
  phone: Yup.string()
    .matches(/^[0-9+\-\s()]+$/, 'Ange ett giltigt telefonnummer')
    .min(8, 'Telefonnummer måste vara minst 8 siffror')
    .required('Ange ditt telefonnummer'),
  address: Yup.string()
    .min(5, 'Adressen måste vara minst 5 tecken')
    .required('Ange din adress'),
  notes: Yup.string()
    .max(500, 'Anteckningar får inte vara längre än 500 tecken')
});

// Time slots för städtjänster
const timeSlots = [
  '08:00', '09:00', '10:00', '11:00', '12:00',
  '13:00', '14:00', '15:00', '16:00', '17:00'
];

export default function CleaningBookingForm({ 
  serviceId,
  serviceName = 'Städtjänst',
  onSubmit,
  initialValues = {},
  className = ''
}) {
  const [availableSlots, setAvailableSlots] = useState(timeSlots);
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);
  const toast = useToast();

  const formik = useFormik({
    initialValues: {
      date: null,
      time: '',
      name: '',
      email: '',
      phone: '',
      address: '',
      notes: '',
      acceptTerms: false,
      ...initialValues
    },
    validationSchema,
    onSubmit: async (values, { setSubmitting, resetForm }) => {
      console.log('📅 DEBUG: Booking form submitted', { 
        values, 
        serviceId, 
        serviceName,
        timestamp: new Date().toISOString() 
      });
      try {
        await onSubmit({
          ...values,
          serviceId,
          serviceName
        });
        
        console.log('✅ DEBUG: Booking successful');
        toast.booking.confirmed();
        resetForm();
      } catch (error) {
        console.error('❌ DEBUG: Booking failed', { error: error.message });
        toast.error(error.message || 'Bokningen misslyckades');
      } finally {
        setSubmitting(false);
      }
    }
  });

  // Check availability när datum ändras
  useEffect(() => {
    if (formik.values.date) {
      checkAvailability(formik.values.date);
    }
  }, [formik.values.date]);

  const checkAvailability = async (selectedDate) => {
    setIsCheckingAvailability(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Mock: Remove some slots as "booked"
      const dayOfWeek = selectedDate.getDay();
      const unavailableSlots = dayOfWeek === 6 || dayOfWeek === 0 
        ? ['08:00', '09:00', '17:00'] // Weekend restrictions
        : ['12:00']; // Lunch break
      
      const available = timeSlots.filter(slot => !unavailableSlots.includes(slot));
      setAvailableSlots(available);
      
      // Clear time if not available
      if (formik.values.time && !available.includes(formik.values.time)) {
        formik.setFieldValue('time', '');
      }
    } catch (error) {
      toast.error('Kunde inte kontrollera tillgänglighet');
    } finally {
      setIsCheckingAvailability(false);
    }
  };

  const getFieldError = (fieldName) => {
    return formik.touched[fieldName] && formik.errors[fieldName];
  };

  return (
    <div className={`max-w-2xl mx-auto ${className}`}>
      <div className="bg-white rounded-xl shadow-lg p-6 md:p-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Boka {serviceName}
          </h2>
          <p className="text-gray-600">
            Fyll i formuläret nedan för att boka din städtjänst
          </p>
        </div>

        <form onSubmit={formik.handleSubmit} className="space-y-6">
          {/* Date Selection */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              <Calendar className="inline w-4 h-4 mr-1" />
              Välj datum
            </label>
            <CalendarPicker
              date={formik.values.date}
              setDate={(date) => formik.setFieldValue('date', date)}
              minDate={new Date()}
              className="w-full"
            />
            {getFieldError('date') && (
              <div className="mt-1 flex items-center text-red-600 text-sm">
                <AlertCircle className="w-4 h-4 mr-1" />
                {formik.errors.date}
              </div>
            )}
          </div>

          {/* Time Selection */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              <Clock className="inline w-4 h-4 mr-1" />
              Välj tid
            </label>
            {isCheckingAvailability ? (
              <div className="flex items-center text-gray-500 text-sm">
                <div className="animate-spin w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full mr-2"></div>
                Kontrollerar tillgänglighet...
              </div>
            ) : (
              <div className="grid grid-cols-3 md:grid-cols-5 gap-2">
                {availableSlots.map(slot => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => formik.setFieldValue('time', slot)}
                    className={`
                      p-2 text-sm rounded-lg border-2 transition-all duration-200
                      ${formik.values.time === slot
                        ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      }
                    `}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )}
            {getFieldError('time') && (
              <div className="mt-1 flex items-center text-red-600 text-sm">
                <AlertCircle className="w-4 h-4 mr-1" />
                {formik.errors.time}
              </div>
            )}
          </div>

          {/* Personal Information */}
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                <User className="inline w-4 h-4 mr-1" />
                Namn *
              </label>
              <input
                type="text"
                name="name"
                value={formik.values.name}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ditt namn"
              />
              {getFieldError('name') && (
                <div className="mt-1 flex items-center text-red-600 text-sm">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {formik.errors.name}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                <Mail className="inline w-4 h-4 mr-1" />
                E-post *
              </label>
              <input
                type="email"
                name="email"
                value={formik.values.email}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="din@email.se"
              />
              {getFieldError('email') && (
                <div className="mt-1 flex items-center text-red-600 text-sm">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {formik.errors.email}
                </div>
              )}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                <Phone className="inline w-4 h-4 mr-1" />
                Telefon *
              </label>
              <input
                type="tel"
                name="phone"
                value={formik.values.phone}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="070-123 45 67"
              />
              {getFieldError('phone') && (
                <div className="mt-1 flex items-center text-red-600 text-sm">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {formik.errors.phone}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                <MapPin className="inline w-4 h-4 mr-1" />
                Adress *
              </label>
              <input
                type="text"
                name="address"
                value={formik.values.address}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Gatunamn 123, 12345 Stad"
              />
              {getFieldError('address') && (
                <div className="mt-1 flex items-center text-red-600 text-sm">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {formik.errors.address}
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Anteckningar
            </label>
            <textarea
              name="notes"
              value={formik.values.notes}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="Specifika instruktioner eller önskemål..."
            />
            {getFieldError('notes') && (
              <div className="mt-1 flex items-center text-red-600 text-sm">
                <AlertCircle className="w-4 h-4 mr-1" />
                {formik.errors.notes}
              </div>
            )}
          </div>

          {/* Terms */}
          <div className="flex items-start space-x-3">
            <input
              type="checkbox"
              name="acceptTerms"
              checked={formik.values.acceptTerms}
              onChange={formik.handleChange}
              className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label className="text-sm text-gray-700">
              Jag accepterar{' '}
              <a href="/terms" className="text-blue-600 hover:underline">
                villkoren
              </a>{' '}
              och{' '}
              <a href="/privacy" className="text-blue-600 hover:underline">
                integritetspolicyn
              </a>
            </label>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={formik.isSubmitting || !formik.values.acceptTerms}
            className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-semibold"
          >
            {formik.isSubmitting ? 'Skickar bokning...' : 'Boka städtjänst'}
          </button>
        </form>
      </div>
    </div>
  );
} 