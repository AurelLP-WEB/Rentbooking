// src/pages/ForetagAuth.jsx
import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
  Building2, 
  LogIn, 
  UserPlus, 
  ArrowLeft, 
  CheckCircle, 
  Calendar, 
  MessageSquare, 
  BarChart3,
  Star,
  Shield,
  Zap,
  Users,
  TrendingUp
} from "lucide-react";
import LoginForm from '../forms/LoginForm';
import RegisterForm from '../forms/RegisterForm';

/**
 * Företagsautentiseringssida
 * Välkomnar företag och visar möjligheter med BokaRent
 */
export default function ForetagAuth() {
  const navigate = useNavigate();

  useEffect(() => {
    // Analytics tracking
    if (window.gtag) {
      window.gtag('event', 'page_view', {
        page_title: 'Företagsportal',
        page_location: window.location.href
      });
    }
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          
          {/* Back button */}
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 mb-6 text-blue-600 hover:text-blue-700 font-medium transition-colors p-3 -ml-3 rounded-xl hover:bg-white hover:shadow-md"
            aria-label="Gå tillbaka"
          >
            <ArrowLeft className="w-5 h-5" />
            Tillbaka
          </button>

          {/* Hero Section */}
          <div className="text-center mb-12">
            <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-purple-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Building2 className="w-12 h-12 text-blue-600" />
            </div>
            
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Välkommen till{" "}
              <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Företagsportalen
              </span>
            </h1>
            
            <p className="text-xl text-gray-600 max-w-2xl mx-auto mb-8">
              Anslut ditt företag till BokaRent och nå tusentals potentiella kunder. 
              Förenkla din bokningsprocess och öka din försäljning.
            </p>
          </div>

          {/* Auth Buttons */}
          <div className="grid md:grid-cols-2 gap-6 mb-12 max-w-2xl mx-auto">
            <Link
              to="/login"
              state={{ companyOnly: true }}
              className="group bg-white rounded-2xl p-6 shadow-xl border border-gray-100 hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1"
              aria-label="Logga in som företag"
            >
              <div className="text-center">
                <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:bg-blue-200 transition-colors">
                  <LogIn className="w-8 h-8 text-blue-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">
                  Logga in
                </h3>
                <p className="text-gray-600 mb-4">
                  Redan medlem? Logga in på ditt företagskonto
                </p>
                <div className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold group-hover:bg-blue-700 transition-colors">
                  Fortsätt till inloggning
                </div>
              </div>
            </Link>

            <Link
              to="/register"
              state={{ companyOnly: true }}
              className="group bg-white rounded-2xl p-6 shadow-xl border border-gray-100 hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1"
              aria-label="Skapa företagskonto"
            >
              <div className="text-center">
                <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:bg-green-200 transition-colors">
                  <UserPlus className="w-8 h-8 text-green-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">
                  Skapa konto
                </h3>
                <p className="text-gray-600 mb-4">
                  Ny här? Registrera ditt företag kostnadsfritt
                </p>
                <div className="px-6 py-3 bg-green-600 text-white rounded-xl font-semibold group-hover:bg-green-700 transition-colors">
                  Kom igång gratis
                </div>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
