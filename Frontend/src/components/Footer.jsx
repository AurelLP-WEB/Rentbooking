import React from 'react';
import { Mail, Phone, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  const currentYear = new Date().getFullYear();
  return (
    <footer className="bg-gray-900 text-white">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-md mx-auto">
          <h4 className="text-lg font-semibold border-b border-gray-700 pb-2">Kontakt</h4>
          <div className="space-y-3 text-sm mt-4">
            <a 
              href="tel:+46812345678" 
              className="flex items-center text-gray-300 hover:text-white transition-colors group"
            >
              <Phone className="w-4 h-4 mr-2 group-hover:text-green-400 transition-colors" />
              <span>08-123 456 78</span>
            </a>
            <a 
              href="mailto:info@bokarent.se" 
              className="flex items-center text-gray-300 hover:text-white transition-colors group"
            >
              <Mail className="w-4 h-4 mr-2 group-hover:text-blue-400 transition-colors" />
              <span>info@bokarent.se</span>
            </a>
            <div className="flex items-center text-gray-300">
              <MapPin className="w-4 h-4 mr-2 text-red-400" />
              <span>Stockholm, Sverige</span>
            </div>
            <div className="pt-2 border-t border-gray-800">
              <p className="text-xs text-gray-400 mb-1">Öppettider support:</p>
              <p className="text-xs text-gray-300">Mån-Fre: 08:00-17:00</p>
              <p className="text-xs text-gray-300">Helger: Stängt</p>
              <div className="mt-2">
                <Link to="/kontakt" className="text-xs text-blue-400 hover:underline flex items-center justify-center mt-2">
                  <Mail className="w-4 h-4 mr-1 inline" />
                  Kontakt
                </Link>
              </div>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-6 pt-6 text-center">
            <Link to="/login?admin=true" className="text-xs text-blue-400 hover:underline">Adminlogin</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}