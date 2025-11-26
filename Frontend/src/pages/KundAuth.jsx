// src/pages/KundAuth.jsx
import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from '../AuthProvider';
import {
  User,
  LogIn,
  UserPlus,
  // CheckCircle, // ✅ BORTTAGEN - används inte
  Star,
  BookOpen,
  Heart,
  ArrowLeft,
  Shield,
  Clock,
  Smartphone,
  Award
} from "lucide-react";

/**
 * ✨ MODERNISERAD KUNDAUTENTISERINGSSIDA
 * Professionell och tillgänglig design med modern UX
 */

// ===============================================
// 🎯 FEATURE CARD COMPONENT
// ===============================================
function FeatureCard({ icon: Icon, title, description, color = "text-blue-600" }) {
  return (
    <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-all duration-200">
      <div className={`w-8 h-8 ${color.replace('text-', 'bg-').replace('600', '100')} rounded-lg flex items-center justify-center flex-shrink-0`}>
        <Icon className={`w-4 h-4 ${color}`} />
      </div>
      <div className="text-left">
        <h4 className="font-semibold text-gray-800 mb-1">{title}</h4>
        <p className="text-sm text-gray-600">{description}</p>
      </div>
    </div>
  );
}

// ===============================================
// 🏠 MAIN COMPONENT
// ===============================================
export default function KundAuth() {
  const { user, enableGuestMode } = useAuth();
  const navigate = useNavigate();

  // Hantera gästläge aktivering
  const handleGuestMode = () => {
    console.log('🎭 Aktiverar gästläge från KundAuth');
    enableGuestMode();
    navigate('/katalog');
  };

  // Redirect om redan inloggad
  useEffect(() => {
    if (user && user.roll !== 'foretag') {
      navigate('/katalog');
    }
  }, [user, navigate]);

  // Analytics
  useEffect(() => {
    if (window.gtag) {
      window.gtag('event', 'page_view', {
        page_title: 'Customer Auth',
        page_location: window.location.href
      });
    }
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="container mx-auto p-4 md:p-6">
        <div className="max-w-2xl mx-auto">
          
          {/* Main Card */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
            
            {/* Header Section */}
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-8 text-white text-center">
              <div className="w-20 h-20 bg-white bg-opacity-20 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <User className="w-10 h-10 text-white" />
              </div>
              <h1 className="text-3xl md:text-4xl font-bold mb-3">
                Välkommen till Kundportalen
              </h1>
              <p className="text-blue-100 text-lg max-w-md mx-auto">
                Upptäck, boka och hantera alla dina tjänster på ett smidigt sätt
              </p>
            </div>

            {/* Action Buttons Section */}
            <div className="p-8">
              <div className="grid gap-4 mb-8">
                <Link
                  to="/login"
                  className="group bg-blue-600 hover:bg-blue-700 text-white py-4 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center gap-3 transform hover:scale-105 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  aria-label="Logga in som befintlig kund"
                >
                  <LogIn className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  Logga in som kund
                  <div className="ml-auto opacity-70 group-hover:opacity-100">
                    <Shield className="w-4 h-4" />
                  </div>
                </Link>
                
                <Link
                  to="/register"
                  className="group bg-green-600 hover:bg-green-700 text-white py-4 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center gap-3 transform hover:scale-105 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
                  aria-label="Skapa nytt kundkonto"
                >
                  <UserPlus className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  Skapa kundkonto
                  <div className="ml-auto opacity-70 group-hover:opacity-100">
                    <Award className="w-4 h-4" />
                  </div>
                </Link>

                {/* Guest browsing option */}
                <button
                  onClick={handleGuestMode}
                  className="group border-2 border-gray-300 hover:border-blue-500 text-gray-700 hover:text-blue-700 py-3 px-6 rounded-xl font-medium transition-all duration-200 flex items-center justify-center gap-3 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 w-full"
                  aria-label="Fortsätt som gäst"
                >
                  <BookOpen className="w-4 h-4 group-hover:scale-110 transition-transform" />
                  Fortsätt som gäst
                </button>
              </div>

              {/* Features Section */}
              <div className="border-t border-gray-200 pt-8">
                <div className="text-center mb-6">
                  <h2 className="text-2xl font-bold text-gray-800 mb-2">
                    Fördelar med kundkonto
                  </h2>
                  <p className="text-gray-600">
                    Få tillgång till alla våra exklusiva funktioner
                  </p>
                </div>

                <div className="grid gap-4">
                  <FeatureCard
                    icon={Smartphone}
                    title="Enkel onlinebokning"
                    description="Boka tjänster 24/7 direkt från din telefon eller dator"
                    color="text-blue-600"
                  />
                  <FeatureCard
                    icon={Heart}
                    title="Spara favoriter"
                    description="Markera och återkom enkelt till dina favorittjänster"
                    color="text-red-600"
                  />
                  <FeatureCard
                    icon={Clock}
                    title="Bokningshistorik"
                    description="Se alla dina tidigare bokningar och tjänster"
                    color="text-green-600"
                  />
                  <FeatureCard
                    icon={Star}
                    title="Lämna recensioner"
                    description="Dela din upplevelse och hjälp andra kunder"
                    color="text-yellow-600"
                  />
                </div>
              </div>

              {/* Quick Stats */}
              {/* BORTTAGEN: Informationsruta med nöjda kunder, betyg och tjänster */}

              {/* Navigation */}
              <div className="text-center mt-8 pt-6 border-t border-gray-200">
                <Link
                  to="/katalog"
                  className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium transition-colors group focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded-lg px-3 py-2"
                  aria-label="Gå tillbaka till katalog"
                >
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  Tillbaka till katalog
                </Link>
              </div>

              {/* Company portal link */}
              <div className="text-center mt-4">
                <p className="text-sm text-gray-500 mb-2">Är du företag?</p>
                <Link
                  to="/foretag-auth"
                  className="text-sm text-purple-600 hover:text-purple-700 font-medium underline transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 rounded px-2 py-1"
                >
                  Gå till företagsportalen →
                </Link>
              </div>
            </div>
          </div>

          {/* Security Notice */}
          <div className="mt-6 bg-green-50 border border-green-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <Shield className="w-4 h-4 text-green-600" />
              </div>
              <div>
                <h4 className="font-semibold text-green-800 mb-1">
                  Säker och trygg
                </h4>
                <p className="text-sm text-green-700">
                  All data krypteras och behandlas enligt GDPR. 
                  Vi delar aldrig dina uppgifter med tredje part.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
