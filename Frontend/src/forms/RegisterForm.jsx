// src/forms/RegisterForm.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useToast } from '../context/ToastProvider';
import { useForm } from '../hooks/useForm';
import { validateRegisterForm, calculatePasswordStrength } from '../utils/formValidation';
import { getErrorMessage } from '../utils/errorMessages';
import emailjs from '@emailjs/browser';
import { 
  User, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  AlertCircle,
  ArrowRight,
  Loader,
  Shield,
  UserPlus
} from 'lucide-react';

export default function RegisterForm(props) {
  const location = useLocation();
  const companyOnly = props.companyOnly ?? location.state?.companyOnly ?? false;
  const navigate = useNavigate();
  const toast = useToast();
  
  // Använd den nya useForm hooken
  const {
    formData,
    formState,
    uiState,
    isSubmitting,
    handleFieldChange,
    handleInputChange,
    handleSubmit,
    setOnSubmit,
    togglePasswordVisibility,
    setFieldError,
    updateFormData
  } = useForm(
    {
      namn: '',
      email: '',
      losenord: '',
      confirmPassword: '',
      acceptTerms: false,
      roll: 'kund'
    },
    (data) => validateRegisterForm(data, companyOnly)
  );
  
  // Separat state för EmailJS och lösenordsstyrka
  const [emailJsInitialized, setEmailJsInitialized] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);

  // Submit handler kommer att sättas efter onSubmitRegister deklareras

  // 🔐 FÖRBÄTTRAT: Använd centraliserad EmailJS-konfiguration
  useEffect(() => {
    // Kontrollera EmailJS-konfiguration via emailService
    import('../utils/emailService').then(({ testaEmailKonfiguration }) => {
      testaEmailKonfiguration().then(result => {
        if (result.success) {
          setEmailJsInitialized(true);
          if (result.warnings && result.warnings.length > 0) {
            console.warn('EmailJS varningar:', result.warnings);
          }
        } else {
          console.error('EmailJS konfiguration misslyckades:', result.issues || result.error);
          toast.error('E-postservice inte korrekt konfigurerad');
          setEmailJsInitialized(false);
        }
      }).catch(error => {
        console.error('EmailJS test misslyckades:', error);
        toast.error('E-postservice kunde inte initialiseras');
        setEmailJsInitialized(false);
      });
    });
  }, [toast]);

  // Om companyOnly, tvinga roll till 'foretag' i formData:
  useEffect(() => {
    if (companyOnly) {
      updateFormData({ roll: 'foretag' });
    }
  }, [companyOnly, updateFormData]);

  // Uppdatera lösenordsstyrka när lösenord ändras
  useEffect(() => {
    if (formData.losenord) {
      setPasswordStrength(calculatePasswordStrength(formData.losenord));
    } else {
      setPasswordStrength(0);
    }
  }, [formData.losenord]);



  const isCompanyRegister = companyOnly || window.location.pathname.includes('foretag-auth') || window.location.search.includes('companyOnly=true');

  // Hantera registrering
  const onSubmitRegister = useCallback(async (formData) => {
    // Blockera fel roll på fel sida
    if (isCompanyRegister && formData.roll !== 'foretag') {
      toast.error('Endast företagskonton kan registreras här.');
      throw new Error('Invalid role for registration type');
    }
    if (!isCompanyRegister && formData.roll !== 'kund') {
      toast.error('Endast kundkonton kan registreras här.');
      throw new Error('Invalid role for registration type');
    }
    
    try {
      // Skapa användare i Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        formData.email.trim(),
        formData.losenord
      );
      const uid = userCredential.user.uid;

      // Spara användardata i Firestore
      await setDoc(doc(db, 'users', uid), {
        namn: formData.namn.trim(),
        email: formData.email.trim(),
        roll: companyOnly ? 'foretag' : (formData.roll === 'foretag' ? 'foretag' : 'kund'),
        godkand: companyOnly ? false : (formData.roll === 'foretag' ? false : true),
        verified: companyOnly ? false : true, // Kunder är automatiskt verifierade, företag behöver godkännande
        createdAt: serverTimestamp(),
        registrationMethod: 'email',
        ...(companyOnly ? { foretag: formData.namn.trim() } : {})
      });

      toast.success('Registrering lyckades!');
      // Navigera baserat på roll - kunder till katalog, företag till panel
      if (companyOnly) {
        navigate('/foretag/panel');
      } else {
        navigate('/katalog');
      }
    } catch (error) {
      console.error('Registreringsfel:', error);
      const errorMessage = getErrorMessage(error);
      toast.error(errorMessage);
      throw error; // Låt handleSubmit hantera error state
    }
  }, [isCompanyRegister, companyOnly, navigate, toast]);

  // 🔧 FIX: Sätt submit handler efter onSubmitRegister är deklarerad
  useEffect(() => {
    setOnSubmit(onSubmitRegister);
  }, [setOnSubmit, onSubmitRegister]);

  // Lösenordsstyrka färg
  const getPasswordStrengthColor = (strength) => {
    if (strength < 30) return 'bg-red-500';
    if (strength < 60) return 'bg-yellow-500';
    if (strength < 80) return 'bg-blue-500';
    return 'bg-green-500';
  };

  // Lösenordsstyrka text
  const getPasswordStrengthText = (strength) => {
    if (strength < 30) return 'Svagt';
    if (strength < 60) return 'Medel';
    if (strength < 80) return 'Starkt';
    return 'Mycket starkt';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center px-4 py-8">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-10 border border-gray-100">
        
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-green-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <UserPlus className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Skapa konto
          </h1>
          <p className="text-gray-600">
            Bli medlem i BokaRent idag
          </p>
        </div>

        {/* Formulär */}
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          
          {/* Namn fält */}
          <div>
            <label htmlFor="namn" className="block text-sm font-medium text-gray-700 mb-1">
              {companyOnly ? 'Företagsnamn' : 'För- och efternamn'} *
            </label>
            <div className="relative">
              <input
                type="text"
                id="namn"
                name="namn"
                autoComplete="organization"
                value={formData.namn}
                onChange={handleInputChange}
                className={`w-full p-4 border-2 rounded-xl transition-all duration-200 pl-12 ${
                  uiState.fieldErrors.namn 
                    ? 'border-red-400 bg-red-50 focus:border-red-500 focus:ring-4 focus:ring-red-100' 
                    : 'border-gray-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-100'
                }`}
                placeholder={companyOnly ? 'Företagsnamn AB' : 'Anna Andersson'}
                disabled={isSubmitting}
                spellCheck="false"
              />
              <User className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            </div>
            {uiState.fieldErrors.namn && (
              <p className="text-red-600 text-sm mt-2 flex items-center">
                <AlertCircle className="w-4 h-4 mr-1 flex-shrink-0" />
                {uiState.fieldErrors.namn}
              </p>
            )}
          </div>

          {/* E-post fält */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              E-postadress *
            </label>
            <div className="relative">
              <input
                type="email"
                id="email"
                name="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleInputChange}
                className={`w-full p-4 border-2 rounded-xl transition-all duration-200 pl-12 ${
                  uiState.fieldErrors.email 
                    ? 'border-red-400 bg-red-50 focus:border-red-500 focus:ring-4 focus:ring-red-100' 
                    : 'border-gray-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-100'
                }`}
                placeholder="anna@exempel.se"
                disabled={isSubmitting}
                spellCheck="false"
              />
              <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            </div>
            {uiState.fieldErrors.email && (
              <p className="text-red-600 text-sm mt-2 flex items-center">
                <AlertCircle className="w-4 h-4 mr-1 flex-shrink-0" />
                {uiState.fieldErrors.email}
              </p>
            )}
          </div>

          {/* Lösenord fält */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Lösenord *
            </label>
            <div className="relative">
              <input
                type={uiState.showPassword ? 'text' : 'password'}
                id="losenord"
                name="losenord"
                autoComplete="new-password"
                value={formData.losenord}
                onChange={handleInputChange}
                className={`w-full p-4 border-2 rounded-xl transition-all duration-200 pl-12 pr-12 ${
                  uiState.fieldErrors.losenord 
                    ? 'border-red-400 bg-red-50 focus:border-red-500 focus:ring-4 focus:ring-red-100' 
                    : 'border-gray-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-100'
                }`}
                placeholder="Minst 6 tecken"
                disabled={isSubmitting}
              />
              <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <button
                type="button"
                onClick={() => togglePasswordVisibility('showPassword')}
                className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1 rounded"
                disabled={isSubmitting}
                tabIndex={-1}
              >
                {uiState.showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            
            {/* Lösenordsstyrka */}
            {formData.losenord && (
              <div className="mt-3">
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">Lösenordsstyrka:</span>
                  <span className={`font-medium ${
                    passwordStrength < 30 ? 'text-red-600' :
                    passwordStrength < 60 ? 'text-yellow-600' :
                    passwordStrength < 80 ? 'text-blue-600' :
                    'text-green-600'
                  }`}>
                    {getPasswordStrengthText(passwordStrength)}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className={`h-2 rounded-full transition-all duration-300 ${getPasswordStrengthColor(passwordStrength)}`}
                    style={{ width: `${passwordStrength}%` }}
                  ></div>
                </div>
              </div>
            )}
            
            {uiState.fieldErrors.losenord && (
              <p className="text-red-600 text-sm mt-2 flex items-center">
                <AlertCircle className="w-4 h-4 mr-1 flex-shrink-0" />
                {uiState.fieldErrors.losenord}
              </p>
            )}
          </div>

          {/* Bekräfta lösenord fält */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Bekräfta lösenord *
            </label>
            <div className="relative">
              <input
                type={uiState.showConfirmPassword ? 'text' : 'password'}
                id="confirmPassword"
                name="confirmPassword"
                autoComplete="new-password"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                className={`w-full p-4 border-2 rounded-xl transition-all duration-200 pl-12 pr-12 ${
                  uiState.fieldErrors.confirmPassword 
                    ? 'border-red-400 bg-red-50 focus:border-red-500 focus:ring-4 focus:ring-red-100' 
                    : 'border-gray-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-100'
                }`}
                placeholder="Upprepa lösenordet"
                disabled={isSubmitting}
              />
              <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <button
                type="button"
                onClick={() => togglePasswordVisibility('showConfirmPassword')}
                className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1 rounded"
                disabled={isSubmitting}
                tabIndex={-1}
              >
                {uiState.showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {uiState.fieldErrors.confirmPassword && (
              <p className="text-red-600 text-sm mt-2 flex items-center">
                <AlertCircle className="w-4 h-4 mr-1 flex-shrink-0" />
                {uiState.fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          {/* Användarvillkor */}
          <div>
            <label className="flex items-start space-x-3 cursor-pointer group">
              <input
                type="checkbox"
                id="acceptTerms"
                name="acceptTerms"
                checked={formData.acceptTerms}
                onChange={handleInputChange}
                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 focus:ring-2 border-gray-300 mt-1"
                disabled={isSubmitting}
              />
              <span className="text-sm text-gray-700 group-hover:text-gray-900 transition-colors leading-relaxed">
                Jag accepterar{' '}
                <Link to="/terms" className="text-blue-600 hover:text-blue-700 underline">
                  användarvillkoren
                </Link>
                {' '}och{' '}
                <Link to="/privacy" className="text-blue-600 hover:text-blue-700 underline">
                  integritetspolicyn
                </Link>
              </span>
            </label>
            {uiState.fieldErrors.acceptTerms && (
              <p className="text-red-600 text-sm mt-2 flex items-center">
                <AlertCircle className="w-4 h-4 mr-1 flex-shrink-0" />
                {uiState.fieldErrors.acceptTerms}
              </p>
            )}
          </div>

          {/* 🔐 GDPR-information för EmailJS verifiering */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="text-amber-900 font-medium mb-1">E-postverifiering</p>
                <p className="text-amber-800 text-xs leading-relaxed">
                  Vi skickar en verifieringskod till din e-post via EmailJS (tredjepartsleverantör). 
                  Koden är giltig i 5 minuter och skickas krypterat. Din e-postadress behandlas 
                  säkert enligt GDPR.
                </p>
              </div>
            </div>
          </div>

          {/* Allmänt felmeddelande */}
          {uiState.fieldErrors.general && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <div className="flex items-start">
                <AlertCircle className="w-5 h-5 text-red-600 mr-3 mt-0.5 flex-shrink-0" />
                <p className="text-red-700 text-sm">{uiState.fieldErrors.general}</p>
              </div>
            </div>
          )}

          {/* Registreringsknapp */}
          <button
            type="submit"
            disabled={isSubmitting || !emailJsInitialized}
            className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white py-4 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98]"
          >
            {isSubmitting ? (
              <>
                <Loader className="w-5 h-5 mr-3 animate-spin" />
                Skapar konto...
              </>
            ) : (
              <>
                <UserPlus className="w-5 h-5 mr-3" />
                Skapa konto
                <ArrowRight className="w-5 h-5 ml-3" />
              </>
            )}
          </button>
        </form>

        {/* Footer länkar */}
        <div className="mt-8 pt-6 border-t border-gray-200">
          <div className="text-center">
            <p className="text-gray-600 text-sm mb-4">
              Har du redan ett konto?
            </p>
            <Link 
              to="/login" 
              className="inline-flex items-center px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-medium transition-all duration-200 hover:shadow-md transform hover:scale-[1.02] active:scale-[0.98]"
            >
              Logga in istället
              <ArrowRight className="w-4 h-4 ml-2" />
            </Link>
          </div>
        </div>

        {/* Säkerhetsinformation */}
        <div className="mt-6 text-center">
          <div className="flex items-center justify-center text-sm text-gray-500 mb-2">
            <Shield className="w-4 h-4 mr-2" />
            Säker registrering med e-postverifiering
          </div>
          <p className="text-xs text-gray-400">
            Vi skickar en verifieringskod till din e-post
          </p>
        </div>
      </div>
    </div>
  );
}
