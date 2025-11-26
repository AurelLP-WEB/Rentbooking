// src/components/BottomNav.jsx
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Search, Calendar, Tag, User, AlertCircle } from 'lucide-react';
import { useAuth } from '../AuthProvider';
import { useNavVisibility } from '../context/NavVisibilityContext';

const HIDDEN_ROUTES = [
  '/login',
  '/register',
  '/verify',
  '/unauthorized',
  '/foretag/panel', // 👈 ascunde doar pe dashboard
  '/foretag/kalender/ny-tjanst',
  '/foretag/kalender',
  '/foretag/recensioner',
  '/foretag/profil',
  '//foretag/anstallda',
  '/foretag/kundbokningar',
  '/foretag/meddelanden',
  '/foretag/notifikationer',
];





const TOAST_DURATION = 2000;

export default function BottomNav() {
  const auth = useAuth() || {};
  const user = auth.user ?? auth.currentUser ?? auth;
  const isAuthenticated = typeof auth.isAuthenticated === 'boolean' ? auth.isAuthenticated : !!user;

  const navigate = useNavigate();
  const location = useLocation();
  const { isNavVisible } = useNavVisibility();

  const [isOverlayOpen, setIsOverlayOpen] = useState(typeof window !== 'undefined' && window.__HIDE_NAV__ === true);

  useEffect(() => {
    const interval = setInterval(() => {
      const current = typeof window !== 'undefined' && window.__HIDE_NAV__ === true;
      setIsOverlayOpen(current);
    }, 200);
    return () => clearInterval(interval);
  }, []);

  const [authWarningVisible, setAuthWarningVisible] = useState(false);
  const [pendingRoute, setPendingRoute] = useState(null);

  useEffect(() => {
    console.log('[BottomNav] mounted - current path:', location.pathname);
  }, [location.pathname]);

  const handleProtectedRoute = useCallback(
    (route) => {
      setAuthWarningVisible(true);
      setPendingRoute(route);
      const t = setTimeout(() => {
        setAuthWarningVisible(false);
        setPendingRoute(null);
        navigate('/login', { state: { from: route } });
      }, TOAST_DURATION);
      return () => clearTimeout(t);
    },
    [navigate]
  );

  const navItems = useMemo(
    () => [
      { to: '/sok', icon: Search, label: 'Sök', requiresAuth: false },
      { to: '/mina-bokningar', icon: Calendar, label: 'Bokningar', requiresAuth: true },
      { to: '/erbjudanden', icon: Tag, label: 'Erbjudanden', requiresAuth: false },
      { to: '/konto', icon: User, label: 'Konto', requiresAuth: true },
    ],
    []
  );

  const shouldHideNav = useMemo(
    () => HIDDEN_ROUTES.some((r) => location.pathname.startsWith(r)),
    [location.pathname]
  );

  if (!isNavVisible || shouldHideNav || isOverlayOpen) return null;

  return (
    <>
      <div style={{ height: 64 }} />

      {authWarningVisible && (
        <div
          role="alert"
          aria-live="polite"
          className="fixed bottom-20 left-4 right-4 bg-orange-100 border border-orange-300 rounded-lg p-3 shadow-lg z-60 flex items-center gap-3"
        >
          <AlertCircle className="w-5 h-5 text-orange-600" />
          <div className="text-sm text-orange-800">Du måste logga in för att komma åt denna funktion.</div>
        </div>
      )}

      <nav
        role="navigation"
        aria-label="Huvudnavigation"
        className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex justify-around py-2 z-50"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {navItems.map((item) => {
          const isAuthRequired = item.requiresAuth && !isAuthenticated;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={(e) => {
                if (isAuthRequired) {
                  e.preventDefault();
                  handleProtectedRoute(item.to);
                }
              }}
              className={({ isActive }) =>
                `flex flex-col items-center px-3 py-1 text-sm transition-colors ${
                  isActive ? 'text-blue-600' : 'text-gray-700'
                } ${isAuthRequired ? 'opacity-50 cursor-not-allowed' : 'hover:text-blue-600'}`
              }
              aria-current={({ isActive }) => (location.pathname === item.to ? 'page' : undefined)}
              aria-label={item.label}
            >
              <item.icon className="w-6 h-6" aria-hidden="true" />
              <span className="text-xs mt-0.5">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </>
  );
}
