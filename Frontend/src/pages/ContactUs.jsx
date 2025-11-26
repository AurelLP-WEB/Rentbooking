import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { sendContactEmail } from '../utils/emailService';
import { db } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import LoadingSpinner from '../components/LoadingSpinner';
import CaptchaWrapper, { captchaConfig } from '../components/CaptchaWrapper';
import { FormErrorBoundary } from '../components/ErrorBoundaries';
import { useToast } from '../context/ToastProvider';
import { useAuth } from '../AuthProvider';
import { useForm } from '../hooks/useForm';
import { validateEmail, validateName } from '../utils/formValidation';
import { 
  Mail, 
  User, 
  MessageSquare, 
  Phone, 
  Clock, 
  Send, 
  CheckCircle, 
  AlertCircle, 
  Info, 
  MapPin, 
  Shield,
  HeartHandshake,
  MessageCircle,
  Lightbulb,
  Star,
  ArrowLeft
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// ===============================================
// 🧮 HELPER FUNCTIONS - ANVÄNDER STANDARDISERAD VALIDERING
// ===============================================
const validateContactForm = (formData) => {
  const errors = {};
  
  // Använd standardiserad namnvalidering
  const nameError = validateName(formData.name);
  if (nameError) {
    errors.name = nameError;
  }
  
  // Använd standardiserad e-postvalidering
  const emailError = validateEmail(formData.email);
  if (emailError) {
    errors.email = emailError;
  }
  
  // Meddelandevalidering
  if (!formData.message?.trim()) {
    errors.message = 'Meddelande är obligatoriskt';
  } else if (formData.message.trim().length < 10) {
    errors.message = 'Meddelandet måste vara minst 10 tecken';
  } else if (formData.message.trim().length > 2000) {
    errors.message = 'Meddelandet får vara max 2000 tecken';
  }
  
  return errors;
};

// ===============================================
// 📝 FORM FIELD COMPONENT
// ===============================================
function FormField({ 
  id, 
  name, 
  type = 'text', 
  label, 
  placeholder, 
  value, 
  onChange, 
  error, 
  disabled = false, 
  required = false,
  icon: Icon,
  as: Component = 'input',
  rows,
  maxLength,
  className = ''
}) {
  const [focused, setFocused] = useState(false);
  const characterCount = value?.length || 0;
  const showCharacterCount = Component === 'textarea' && maxLength;

  return (
    <div className={`space-y-2 ${className}`}>
      <label 
        htmlFor={id} 
        className="flex items-center gap-2 text-sm font-medium text-gray-700"
      >
        {Icon && <Icon className="w-4 h-4" />}
        {label}
        {required && <span className="text-red-500">*</span>}
      </label>
      
      <div className="relative">
        <Component
          id={id}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          rows={rows}
          maxLength={maxLength}
          className={`w-full p-4 border rounded-xl transition-all duration-200 resize-none ${
            error 
              ? 'border-red-300 focus:border-red-500 focus:ring-red-500' 
              : focused 
                ? 'border-blue-500 focus:border-blue-500 focus:ring-blue-500' 
                : 'border-gray-300 hover:border-gray-400'
          } ${
            disabled 
              ? 'bg-gray-100 cursor-not-allowed text-gray-500' 
              : 'bg-white'
          } focus:ring-2 focus:ring-opacity-20 focus:outline-none`}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        
        {showCharacterCount && (
          <div className={`absolute bottom-3 right-3 text-xs ${
            characterCount > maxLength * 0.9 ? 'text-orange-600' : 'text-gray-500'
          }`}>
            {characterCount}/{maxLength}
          </div>
        )}
      </div>
      
      {error && (
        <div 
          id={`${id}-error`}
          className="flex items-center gap-2 text-sm text-red-600"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}

// ===============================================
// 📞 CONTACT INFO COMPONENT
// ===============================================
function ContactInfo() {
  const contactMethods = [
    {
      icon: Mail,
      label: 'E-post',
      value: 'support@bokarent.se',
      color: 'blue',
      href: 'mailto:support@bokarent.se'
    },
    {
      icon: Phone,
      label: 'Telefon',
      value: '08-123 45 67',
      color: 'green',
      href: 'tel:+46812345567'
    },
    {
      icon: Clock,
      label: 'Öppettider',
      value: 'Måndag-Fredag 09:00-17:00',
      color: 'purple'
    },
    {
      icon: MapPin,
      label: 'Adress',
      value: 'Drottninggatan 123, Stockholm',
      color: 'orange'
    }
  ];

  return (
    <div className="bg-gradient-to-br from-gray-50 to-white rounded-2xl p-6 border border-gray-200">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-6">
        <HeartHandshake className="w-5 h-5 text-blue-600" />
        Andra sätt att nå oss
      </h3>
      
      <div className="space-y-4">
        {contactMethods.map((method, index) => {
          const IconComponent = method.icon;
          const content = (
            <div className="flex items-center gap-4 p-4 bg-white rounded-xl border border-gray-200 hover:shadow-md transition-all duration-200">
              <div className={`p-2 rounded-lg bg-${method.color}-100`}>
                <IconComponent className={`w-5 h-5 text-${method.color}-600`} />
              </div>
              <div>
                <div className="text-sm font-medium text-gray-600">{method.label}</div>
                <div className="text-gray-900 font-medium">{method.value}</div>
              </div>
            </div>
          );

          return method.href ? (
            <a
              key={index}
              href={method.href}
              className="block hover:scale-105 transform transition-transform duration-200"
            >
              {content}
            </a>
          ) : (
            <div key={index} className="block">
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===============================================
// 💡 TIPS COMPONENT
// ===============================================
function HelpfulTips() {
  const tips = [
    'Inkludera ditt bokningsnummer om du har ett',
    'Beskriv problemet så detaljerat som möjligt',
    'Bifoga skärmdumpar om det är relevant',
    'Ange vilken enhet och webbläsare du använder',
    'Berätta vad du förväntade dig skulle hända'
  ];

  return (
    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-200">
      <div className="flex items-start gap-3">
        <Lightbulb className="w-6 h-6 text-blue-600 flex-shrink-0 mt-1" />
        <div>
          <h4 className="font-semibold text-blue-900 mb-3">Tips för snabbare hjälp</h4>
          <ul className="space-y-2">
            {tips.map((tip, index) => (
              <li key={index} className="flex items-start gap-2 text-sm text-blue-800">
                <Star className="w-3 h-3 text-blue-500 mt-0.5 flex-shrink-0" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// ===============================================
// 🛡️ PRIVACY NOTICE
// ===============================================
function PrivacyNotice() {
  return (
    <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl p-6 border border-green-200">
      <div className="flex items-start gap-3">
        <Shield className="w-6 h-6 text-green-600 flex-shrink-0 mt-1" />
        <div>
          <h4 className="font-semibold text-green-900 mb-2">Din integritet är viktig</h4>
          <p className="text-sm text-green-800 mb-3">
            Vi behandlar dina personuppgifter säkert och enligt GDPR. Dina uppgifter används endast för att svara på din förfrågan.
          </p>
          <div className="text-xs text-green-700 space-y-1">
            <div>✓ SSL-krypterad kommunikation</div>
            <div>✓ GDPR-kompatibel datahantering</div>
            <div>⚠️ E-post skickas via EmailJS (tredjepartsleverantör)</div>
            <div>✓ Meddelanden genomgår säkerhetsvalidering</div>
            <div>✓ Rate limiting för spam-skydd</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ===============================================
// 🏠 MAIN CONTACTUS COMPONENT
// ===============================================
export default function ContactUs() {
  const [formData, setFormData] = useState({ 
    name: '', 
    email: '', 
    message: '',
    subject: ''
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const toast = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Pre-fill user data if logged in
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: user.displayName || '',
        email: user.email || ''
      }));
    }
  }, [user]);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  }, [errors]);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    if (loading) return;
    
    // Validate form
    const validationErrors = validateContactForm(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      toast.error('Vänligen korrigera felen i formuläret');
      
      // Focus first error field
      const firstErrorField = Object.keys(validationErrors)[0];
      document.getElementById(firstErrorField)?.focus();
      return;
    }

    setLoading(true);
    setErrors({});
    
    try {
      // Spara i databasen först
      const kontaktData = {
        namn: formData.name.trim(),
        email: formData.email.trim(),
        meddelande: formData.message.trim(),
        ämne: formData.subject.trim() || 'Kontaktförfrågan från BokaRent',
        skapad: serverTimestamp(),
        status: 'ny', // ny, läst, besvarad
        userAgent: navigator.userAgent,
        källa: 'contact_form',
        användareId: user?.uid || null,
        användartyp: user ? 'inloggad' : 'gäst',
        läst: false,
        besvarad: false
      };

      // Spara till Firestore
      const docRef = await addDoc(collection(db, 'kontaktmeddelanden'), kontaktData);
      console.log('Kontaktmeddelande sparat med ID:', docRef.id);

      // Skicka e-post
      await sendContactEmail({
  name: formData.name.trim(),
  email: formData.email.trim(),
  message: formData.message.trim(),
  time: new Date().toLocaleString() // pentru {{time}}
});

      toast.success('Tack för ditt meddelande! Vi återkommer inom 24 timmar.');
      setSubmitted(true);
      
      // Reset form after successful submission
      setFormData({ name: '', email: '', message: '', subject: '' });
      
      // Analytics tracking
      if (window.gtag) {
        window.gtag('event', 'contact_form_submit', {
          event_category: 'engagement',
          event_label: 'contact_us'
        });
      }
      
    } catch (error) {
      console.error('Contact submission error:', error);
      
      let errorMessage = 'Något gick fel. Försök igen senare eller kontakta oss direkt.';
      
      if (error.code === 'network-error') {
        errorMessage = 'Nätverksfel. Kontrollera din internetanslutning och försök igen.';
      } else if (error.code === 'quota-exceeded') {
        errorMessage = 'För många förfrågningar. Vänta en stund innan du försöker igen.';
      } else if (error.message.includes('permission-denied')) {
        errorMessage = 'Kunde inte spara meddelandet. E-post kommer fortfarande att skickas.';
      }
      
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [formData, loading, toast, user]);

  const isFormValid = useMemo(() => {
    return formData.name.trim() && 
           formData.email.trim() && 
           formData.message.trim() && 
           Object.keys(errors).length === 0;
  }, [formData, errors]);

  // Success state
  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-2xl mx-auto">
            <div className="bg-white rounded-2xl shadow-xl p-8 text-center border border-gray-100">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              
              <h1 className="text-3xl font-bold text-gray-900 mb-4">
                Tack för ditt meddelande!
              </h1>
              
              <p className="text-lg text-gray-600 mb-8">
                Vi har tagit emot din förfrågan och återkommer till dig inom 24 timmar.
              </p>
              
              <div className="space-y-4">
                <button
                  onClick={() => navigate('/services')}
                  className="inline-flex items-center px-6 py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transform hover:scale-105 transition-all duration-200 shadow-lg"
                >
                  Utforska tjänster
                </button>
                
                <div>
                  <button
                    onClick={() => {
                      setSubmitted(false);
                      setFormData({ name: '', email: '', message: '', subject: '' });
                    }}
                    className="text-blue-600 hover:text-blue-700 font-medium"
                  >
                    Skicka ett nytt meddelande
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          {/* Back button */}
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 mb-6 text-blue-600 hover:text-blue-700 font-medium transition-colors p-3 -ml-3 rounded-xl hover:bg-white hover:shadow-md"
          >
            <ArrowLeft className="w-5 h-5" />
            Tillbaka
          </button>

          {/* Header */}
          <div className="text-center mb-12">
            <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-purple-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <MessageCircle className="w-12 h-12 text-blue-600" />
            </div>
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Kontakta oss
            </h1>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Vi hjälper dig gärna! Skicka ditt meddelande så återkommer vi så snart som möjligt.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Contact form */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
                <FormErrorBoundary formName="kontaktformulär">
                  <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                  <div className="grid md:grid-cols-2 gap-6">
                    <FormField
                      id="name"
                      name="name"
                      label="Ditt namn"
                      placeholder="För- och efternamn"
                      value={formData.name}
                      onChange={handleChange}
                      error={errors.name}
                      disabled={loading}
                      required
                      icon={User}
                    />

                    <FormField
                      id="email"
                      name="email"
                      type="email"
                      label="E-postadress"
                      placeholder="din.email@exempel.se"
                      value={formData.email}
                      onChange={handleChange}
                      error={errors.email}
                      disabled={loading}
                      required
                      icon={Mail}
                    />
                  </div>

                  <FormField
                    id="subject"
                    name="subject"
                    label="Ämne"
                    placeholder="Vad gäller din förfrågan? (valfritt)"
                    value={formData.subject}
                    onChange={handleChange}
                    error={errors.subject}
                    disabled={loading}
                    icon={Info}
                  />

                  <FormField
                    id="message"
                    name="message"
                    label="Ditt meddelande"
                    placeholder="Beskriv ditt ärende så detaljerat som möjligt..."
                    value={formData.message}
                    onChange={handleChange}
                    error={errors.message}
                    disabled={loading}
                    required
                    icon={MessageSquare}
                    as="textarea"
                    rows={6}
                    maxLength={2000}
                  />

                  {/* 🔐 GDPR-information för EmailJS */}
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                    <div className="flex items-start gap-3">
                      <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <p className="text-blue-900 font-medium mb-1">Information om datahantering</p>
                        <p className="text-blue-800 text-xs leading-relaxed">
                          Genom att skicka detta formulär godkänner du att dina uppgifter behandlas via EmailJS 
                          (tredjepartsleverantör) för att leverera ditt meddelande. Meddelandet genomgår säkerhetsvalidering 
                          och skickas krypterat. Vi sparar även en kopia i vår databas för att kunna svara på din förfrågan.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 🔐 CAPTCHA-wrapper för bot-skydd */}
                  <CaptchaWrapper
                    type="contact"
                    required={captchaConfig.isRequired('contact')}
                    onVerify={(result) => {
                      console.log('CAPTCHA verifierad:', result);
                    }}
                    onError={(error) => {
                      console.warn('CAPTCHA-fel:', error);
                    }}
                  >
                    <button
                      type="submit"
                      disabled={loading || !isFormValid}
                      className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed text-white py-4 px-6 rounded-xl font-semibold text-lg transition-all duration-200 flex items-center justify-center shadow-lg hover:shadow-xl transform hover:scale-105 disabled:hover:scale-100"
                    >
                      {loading ? (
                        <>
                          <LoadingSpinner size="small" className="mr-3" />
                          Skickar meddelande...
                        </>
                      ) : (
                        <>
                          <Send className="w-5 h-5 mr-2" />
                          Skicka meddelande
                        </>
                      )}
                    </button>
                  </CaptchaWrapper>
                </form>
                </FormErrorBoundary>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <ContactInfo />
              <HelpfulTips />
              <PrivacyNotice />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
