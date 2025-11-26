import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore';
import { skickaOtpMail } from '../utils/emailService';
import Header from '../components/Header';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastProvider';
import { 
  Mail, 
  Shield, 
  Check, 
  Send, 
  AlertCircle, 
  Clock,
  Key,
  ArrowRight
} from 'lucide-react';

// Constants
const CODE_LENGTH = 6;
const CODE_EXPIRY_MINUTES = 5;
const RESEND_COOLDOWN = 60;
const MAX_ATTEMPTS = 5;

export default function VerifyForm() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [isBlocked, setIsBlocked] = useState(false);
  const [timeLeft, setTimeLeft] = useState(CODE_EXPIRY_MINUTES * 60);
  const inputRef = useRef(null);
  
  const user = auth.currentUser;
  const uid = user?.uid;
  const email = state?.email;

  // Auto-focus på input
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  // Countdown för kodens giltighet
  useEffect(() => {
    let timer;
    if (timeLeft > 0) {
      timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [timeLeft]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleResend = useCallback(async (isFirst = false) => {
    if (!uid || !email) {
      showToast('Ingen e-post att skicka till', 'error');
      return;
    }

    if (countdown > 0 && !isFirst) {
      showToast(`Vänta ${countdown} sekunder innan du skickar igen`, 'warning');
      return;
    }

    if (isBlocked) {
      showToast('För många försök. Vänta 15 minuter.', 'error');
      return;
    }

    setResendLoading(true);
    
    try {
      const newCode = Math.floor(100000 + Math.random() * 900000).toString();
      const verifRef = doc(db, 'verifications', uid);

      await setDoc(verifRef, {
        userId: uid,
        code: newCode,
        email: email,
        createdAt: serverTimestamp(),
        attempts: 0,
        blocked: false
      }, { merge: true });

      await skickaOtpMail(email, newCode);
      
      if (!isFirst) {
        showToast(`Ny kod skickad till ${email}`, 'success'); // ✅ FIXAT
        
        // Analytics
        if (window.gtag) {
          window.gtag('event', 'verification_code_resent', {
            user_email: email
          });
        }
      }
      
      setCountdown(RESEND_COOLDOWN);
      setTimeLeft(CODE_EXPIRY_MINUTES * 60);
      setAttempts(0);
      setCode('');
      
    } catch (err) {
      console.error('Error sending verification code:', err);
      showToast('Kunde inte skicka kod. Försök igen.', 'error'); // ✅ FIXAT
    } finally {
      setResendLoading(false);
    }
  }, [uid, email, countdown, isBlocked, showToast]); // ✅ FIXAT: Uppdaterad dependency

  // Kontrollera att användaren har kommit från registrering
  useEffect(() => {
    if (!email || !uid) {
      showToast('Ingen e-post att verifiera', 'error'); // ✅ FIXAT
      navigate('/register');
      return;
    }
  }, [email, uid, navigate, showToast]); // ✅ FIXAT: Uppdaterad dependency

  // Skicka kod första gången
  useEffect(() => {
    if (uid && email) {
      handleResend(true);
    }
  }, [uid, email, handleResend]);

  // Countdown timer för återskicka-knapp
  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  // Auto-submit när kod är komplett
  useEffect(() => {
    if (code.length === CODE_LENGTH && !loading) {
      handleVerify();
    }
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleVerify = async (e) => {
    if (e) e.preventDefault();
    
    if (!uid) {
      showToast('Ingen användare inloggad', 'error'); // ✅ FIXAT
      return;
    }

    if (code.length !== CODE_LENGTH) {
      showToast(`Koden måste vara ${CODE_LENGTH} siffror`, 'error'); // ✅ FIXAT
      return;
    }

    if (isBlocked) {
      showToast('För många felaktiga försök. Begär ny kod.', 'error'); // ✅ FIXAT
      return;
    }

    setLoading(true);
    
    try {
      const verifRef = doc(db, 'verifications', uid);
      const verifSnap = await getDoc(verifRef);
      
      if (!verifSnap.exists()) {
        showToast('Ingen kod sparad. Be om ny kod.', 'error'); // ✅ FIXAT
        return;
      }

      const data = verifSnap.data();
      const age = Date.now() - data.createdAt.toMillis();
      
      // Kontrollera om koden har gått ut
      if (age > CODE_EXPIRY_MINUTES * 60 * 1000) {
        showToast('Koden har gått ut. Skicka ny kod.', 'error'); // ✅ FIXAT
        await deleteDoc(verifRef);
        setTimeLeft(0);
        return;
      }

      // Kontrollera om användaren är blockerad
      if (data.blocked || (data.attempts || 0) >= MAX_ATTEMPTS) {
        setIsBlocked(true);
        showToast('För många felaktiga försök. Begär ny kod.', 'error'); // ✅ FIXAT
        return;
      }

      if (code !== data.code) {
        const newAttempts = (data.attempts || 0) + 1;
        setAttempts(newAttempts);
        
        // Uppdatera antal försök
        await updateDoc(verifRef, {
          attempts: newAttempts,
          blocked: newAttempts >= MAX_ATTEMPTS
        });
        
        if (newAttempts >= MAX_ATTEMPTS) {
          setIsBlocked(true);
          showToast('För många felaktiga försök. Begär ny kod.', 'error'); // ✅ FIXAT
        } else {
          showToast(`Felaktig kod. ${MAX_ATTEMPTS - newAttempts} försök kvar.`, 'error'); // ✅ FIXAT
        }
        
        setCode('');
        return;
      }

      // Markera användaren som verifierad
      await updateDoc(doc(db, 'users', uid), {
        verified: true,
        verifiedAt: serverTimestamp()
      });
      
      await deleteDoc(verifRef);
      
      // Analytics
      if (window.gtag) {
        window.gtag('event', 'email_verified', {
          user_email: email,
          verification_time: Date.now()
        });
      }
      
      showToast('E-post verifierad! Välkommen till BokaRent!', 'success'); // ✅ FIXAT
      
      // Navigera baserat på användarroll
      setTimeout(() => {
        const userDoc = doc(db, 'users', uid);
        getDoc(userDoc).then(snap => {
          const userData = snap.data();
          const roll = userData?.roll || 'kund';
          
          if (roll === 'kund') {
            navigate('/katalog');
          } else if (roll === 'foretag') {
            navigate('/foretag/panel');
          } else {
            navigate('/');
          }
        }).catch(() => {
          navigate('/');
        });
      }, 1500);

    } catch (err) {
      console.error('Verification error occurred:', err);
      
      let errorMessage = 'Något gick fel vid verifiering';
      if (err.code === 'permission-denied') {
        errorMessage = 'Du saknar behörighet att verifiera denna kod';
      } else if (err.code === 'unavailable') {
        errorMessage = 'Tjänsten är tillfälligt otillgänglig';
      }
      
      showToast(errorMessage, 'error'); // ✅ FIXAT
    } finally {
      setLoading(false);
    }
  };

  const handleCodeChange = (value) => {
    const numericValue = value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(numericValue);
  };

  if (!email || !uid) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
        <Header />
        <div className="container mx-auto p-6 flex items-center justify-center">
          <div className="bg-white rounded-2xl p-8 shadow-xl text-center">
            <LoadingSpinner size="large" />
            <p className="mt-4 text-gray-600 font-medium">Förbereder verifiering...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <Header />
      <div className="container mx-auto p-6 flex items-center justify-center">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-2xl shadow-2xl p-8 border border-gray-100">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Mail className="w-8 h-8 text-blue-600" />
              </div>
              <h1 className="text-2xl font-bold text-gray-800 mb-2">
                Verifiera din e-post
              </h1>
              <p className="text-gray-600 mb-2">
                Vi har skickat en {CODE_LENGTH}-siffrig kod till
              </p>
              <p className="font-semibold text-blue-600">{email}</p>
              
              {/* Progress indicator */}
              <div className="mt-4 flex items-center justify-center gap-2">
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span className="text-xs text-green-600">Kod skickad</span>
                </div>
                <ArrowRight className="w-3 h-3 text-gray-400" />
                <div className="flex items-center gap-1">
                  <div className={`w-2 h-2 rounded-full ${code.length === CODE_LENGTH ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                  <span className={`text-xs ${code.length === CODE_LENGTH ? 'text-green-600' : 'text-gray-400'}`}>
                    Kod ifylld
                  </span>
                </div>
                <ArrowRight className="w-3 h-3 text-gray-400" />
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
                  <span className="text-xs text-gray-400">Verifierad</span>
                </div>
              </div>
            </div>

            {/* Time remaining */}
            {timeLeft > 0 && (
              <div className="mb-6 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                <div className="flex items-center gap-2 text-amber-700">
                  <Clock className="w-4 h-4" />
                  <span className="text-sm font-medium">
                    Kod gäller i {formatTime(timeLeft)}
                  </span>
                </div>
              </div>
            )}

            {/* Blocked warning */}
            {isBlocked && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl">
                <div className="flex items-center gap-2 text-red-700">
                  <AlertCircle className="w-5 h-5" />
                  <div>
                    <p className="font-semibold">För många felaktiga försök</p>
                    <p className="text-sm">Begär en ny kod för att fortsätta</p>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-6">
              <div>
                <label htmlFor="code" className="block text-sm font-medium text-gray-700 mb-2">
                  <Key className="w-4 h-4 inline mr-1" />
                  Verifieringskod
                </label>
                <div className="relative">
                  <input
                    ref={inputRef}
                    id="code"
                    type="text"
                    value={code}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    placeholder="000000"
                    className={`w-full px-4 py-4 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center text-2xl font-mono tracking-widest transition-colors ${
                      isBlocked ? 'bg-gray-100 border-gray-300' : 'border-gray-300'
                    } ${code.length === CODE_LENGTH ? 'border-green-400 bg-green-50' : ''}`}
                    required
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={CODE_LENGTH}
                    autoComplete="one-time-code"
                    disabled={isBlocked || loading}
                  />
                  {code.length === CODE_LENGTH && !loading && (
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      <Check className="w-5 h-5 text-green-500" />
                    </div>
                  )}
                </div>
                <div className="mt-2 flex justify-between items-center">
                  <p className="text-xs text-gray-500">
                    Ange den {CODE_LENGTH}-siffriga koden från e-posten
                  </p>
                  {attempts > 0 && !isBlocked && (
                    <p className="text-xs text-orange-600">
                      {MAX_ATTEMPTS - attempts} försök kvar
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || code.length !== CODE_LENGTH || isBlocked}
                className="w-full px-4 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium flex items-center justify-center gap-2 shadow-lg"
              >
                {loading ? (
                  <>
                    <LoadingSpinner size="small" />
                    Verifierar...
                  </>
                ) : (
                  <>
                    <Shield className="w-5 h-5" />
                    Verifiera e-post
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-gray-200 text-center">
              <p className="text-sm text-gray-600 mb-4">
                Fick du ingen kod?
              </p>
              
              <button
                onClick={() => handleResend(false)}
                disabled={resendLoading || countdown > 0 || isBlocked}
                className="px-6 py-3 bg-gray-600 text-white rounded-xl hover:bg-gray-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors text-sm font-medium flex items-center justify-center gap-2 mx-auto shadow-md"
              >
                {resendLoading ? (
                  <>
                    <LoadingSpinner size="small" />
                    Skickar...
                  </>
                ) : countdown > 0 ? (
                  <>
                    <Clock className="w-4 h-4" />
                    Skicka igen om {countdown}s
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Skicka ny kod
                  </>
                )}
              </button>
            </div>

            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-xl">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-blue-700">
                  <p className="font-medium mb-2">Tips för verifiering:</p>
                  <ul className="text-xs space-y-1">
                    <li>• Kontrollera även skräppost/spam-mappen</li>
                    <li>• Koden är giltig i {CODE_EXPIRY_MINUTES} minuter</li>
                    <li>• Använd bara siffror 0-9</li>
                    <li>• Koden skickas automatiskt när den är komplett</li>
                    <li>• Max {MAX_ATTEMPTS} försök per kod</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}