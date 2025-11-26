import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Menu, X, User, LogOut, Settings, Tag, Building2, ShoppingBag, Calendar, Package, FileText, Bell, MessageCircle, CreditCard, Mail, Star, UserPlus, Search } from 'lucide-react'
import { useAuth } from '../AuthProvider';
import CartIcon from './CartIcon'
import useNotifications from '../hooks/useNotifications';
import CartSidebar from './CartSidebar';

export default function Header() {
  const navigate = useNavigate()
  const { user, userProfile, logOut, isGuest, getUserDisplayName, getUserInitials } = useAuth()
  const { unreadCount, error: notificationError } = useNotifications()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const [isCartOpen, setIsCartOpen] = useState(false);
  const userMenuRef = React.useRef();
  const mobileMenuRef = React.useRef();

  // För admin-notifikationer
  const antalNyaBokningar = 0

  // Hantera notifikationsfel tyst - inte visa för användaren
  useEffect(() => {
    if (notificationError) {
      console.warn('Notification error in Header (handled gracefully):', notificationError);
    }
  }, [notificationError]);

  const handleLogout = useCallback(() => {
    logOut()
    setIsUserMenuOpen(false)
    setIsMobileMenuOpen(false)
    navigate('/')
  }, [logOut, navigate])

  const closeAllMenus = useCallback(() => {
    setIsMobileMenuOpen(false)
    setIsUserMenuOpen(false)
  }, [])

  // Funktion för att visa rätt namn och ikon - memoized
  const userInfo = useMemo(() => {
    // Gästläge
    if (isGuest) {
      return {
        name: 'Gäst',
        icon: User,
        type: 'gäst',
        initials: 'G'
      };
    }

    // Inte inloggad och inte gäst
    if (!user || !userProfile) {
      return {
        name: 'Ej inloggad',
        icon: User,
        type: 'ej_inloggad',
        initials: 'U'
      };
    }

    // Admin
    if (userProfile?.roll === 'admin') {
      return {
        name: userProfile.namn || userProfile.name || userProfile.email?.split('@')[0] || 'Admin',
        icon: Settings,
        type: 'admin',
        initials: getUserInitials()
      }
    }

    // Företag
    if (userProfile?.roll === 'foretag' || userProfile?.roll === 'företag') {
      return {
        name: userProfile.foretag || userProfile.namn || userProfile.name || userProfile.email?.split('@')[0] || 'Företag',
        icon: Building2,
        type: 'företag',
        initials: getUserInitials()
      }
    }

    // Kund
    return {
      name: userProfile.namn || userProfile.name || userProfile.email?.split('@')[0] || 'Användare',
      icon: User,
      type: 'kund',
      initials: getUserInitials()
    }
  }, [user, userProfile, isGuest, getUserInitials])

  // Förhindra body scroll när mobil-meny är öppen
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [isMobileMenuOpen]);

  // Använd userProfile?.roll istället för user?.roll - memoized
  const userRoles = useMemo(() => ({
    isAdmin: !isGuest && userProfile?.roll === 'admin',
    isCompany: !isGuest && userProfile?.roll === 'foretag',
    isCustomer: !isGuest && userProfile?.roll === 'kund',
    isGuest: isGuest,
    canAccessFeatures: isGuest || !!user // Gäster och inloggade kan använda grundfunktioner
  }), [userProfile?.roll, isGuest, user])

  const handleLogoClick = useCallback((e) => {
    e.preventDefault();
    if (userProfile?.roll === 'foretag') {
      navigate('/foretag/panel');
    } else if (userProfile?.roll === 'kund') {
      navigate('/katalog');
    } else if (userProfile?.roll === 'admin') {
      navigate('/admin/panel');
    } else {
      navigate('/');
    }
  }, [userProfile?.roll, navigate])

  // Stäng menyer när man klickar utanför
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target) &&
        isUserMenuOpen
      ) {
        setIsUserMenuOpen(false);
      }
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(event.target) &&
        isMobileMenuOpen
      ) {
        setIsMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isUserMenuOpen, isMobileMenuOpen]);

  return (
    <header className="bg-white shadow-md sticky top-0 z-50">
      <nav className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link
            onClick={e => { handleLogoClick(e); closeAllMenus(); }}
            onMouseDown={e => e.currentTarget.blur()}
            className="text-2xl font-bold text-blue-600 hover:text-blue-700 transition-colors"
            aria-label="BokaRent - Gå till startsidan"
          >
            BokaRent
          </Link>

          {/* Main Navigation */}
          <div className="hidden lg:flex items-center space-x-6">
            {/* Sök för gäster - endast på desktop */}
            {isGuest && (
              <Link
                to="/sok"
                className="flex items-center gap-2 text-gray-700 hover:text-blue-600 transition-colors px-3 py-2 rounded-lg hover:bg-gray-50"
                onClick={closeAllMenus}
              >
                <Search className="w-4 h-4" />
                <span className="font-medium">Sök tjänster</span>
              </Link>
            )}
          </div>

          {/* Right Side Actions */}
          <div className="flex items-center space-x-3">
            {/* Sök för gäster - mobil/tablet */}
            {isGuest && (
              <Link
                to="/sok"
                className="lg:hidden p-2 text-gray-700 hover:text-blue-600 transition-colors rounded-lg hover:bg-gray-50"
                onClick={closeAllMenus}
                aria-label="Sök tjänster"
              >
                <Search className="w-5 h-5" />
              </Link>
            )}

            {/* Cart Icon - Visa för gäster och kunder */}
            {(isGuest || !userProfile || userProfile.roll === 'kund' || userProfile.roll === undefined) && (
              <>
                <CartIcon onClick={() => {
                  closeAllMenus();
                  setIsCartOpen(true);
                }} />
                <CartSidebar isOpen={isCartOpen} setIsOpen={setIsCartOpen} />
              </>
            )}

            {/* Login/Register - Endast för icke-inloggade och icke-gäster */}
            {!user && !isGuest && (
              <>
                <Link
                  to="/login"
                  className="hidden md:block text-gray-700 hover:text-blue-600 transition-colors px-3 py-2 rounded-lg hover:bg-gray-50"
                  onClick={closeAllMenus}
                >
                  Logga in
                </Link>
                <Link
                  to="/register"
                  className="hidden md:block px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  onClick={closeAllMenus}
                >
                  Registrera
                </Link>
              </>
            )}

            {/* User Menu - För inloggade användare och gäster */}
            {(user || isGuest) && (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center space-x-2 px-4 py-3 sm:px-3 sm:py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                  aria-label="Användarmeny"
                >
                  <userInfo.icon className="w-4 h-4 text-gray-600" />
                  <div className="text-sm font-medium hidden sm:block">
                    <span className="block text-gray-900">{userInfo.name}</span>
                    <span className="text-xs text-gray-500 capitalize">
                      {userInfo.type}
                    </span>
                  </div>
                </button>

                {/* User Dropdown */}
                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <div className="flex items-center space-x-2">
                        <userInfo.icon className="w-5 h-5 text-gray-600" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {userInfo.name}
                          </p>
                          {user?.email && (
                            <p className="text-sm text-gray-500">{user.email}</p>
                          )}
                          <p className="text-xs text-blue-600 capitalize font-medium">
                            {userInfo.type}
                            {!isGuest && ` • ${userProfile?.roll || 'användare'}`}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Profil länk - bara för inloggade användare */}
                    {!isGuest && (
                      <Link
                        to="/profil"
                        className="flex items-center px-4 py-3 sm:py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <userInfo.icon className="w-4 h-4 mr-2" />
                        Min profil
                      </Link>
                    )}

                    {/* Extra kundlänkar */}
                    {userProfile?.roll === 'kund' && (
                      <>
                        <Link
                          to="/favoriter"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <span><svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 21l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41 0.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.18L12 21z" /></svg></span>
                          Favoriter
                        </Link>
                        <Link
                          to="/mina-bokningar"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          Mina bokningar
                        </Link>
                        <Link
                          to="/meddelanden"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <MessageCircle className="w-4 h-4 mr-2" />
                          Meddelanden
                        </Link>
                      </>
                    )}

                    {/* Företag-specifika länkar */}
                    {(userProfile?.roll === 'foretag' || userProfile?.roll === 'företag') && (
                      <>
                        <div className="border-t border-gray-100 my-1"></div>
                        <div className="px-4 py-1">
                          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                            Företag
                          </p>
                        </div>

                        <Link
                          to="/foretag/panel"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Building2 className="w-4 h-4 mr-2" />
                          Företagspanel
                        </Link>
                        <Link
                          to="/foretag/profil"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Settings className="w-4 h-4 mr-2" />
                          Profil & Inställningar
                        </Link>
                        <Link
                          to="/foretag/anstallda"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <User className="w-4 h-4 mr-2" />
                          Anställda
                        </Link>
                        <Link
                          to="/foretag/kundbokningar"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Calendar className="w-4 h-4 mr-2" />
                          Kundbokningar
                        </Link>
                        <Link
                          to="/foretag/tjanster"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Package className="w-4 h-4 mr-2" />
                          Mina tjänster
                        </Link>
                        <Link
                          to="/foretag/kalender"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Calendar className="w-4 h-4 mr-2" />
                          Kalender
                        </Link>
                        <Link
                          to="/foretag/betalningar"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <CreditCard className="w-4 h-4 mr-2" />
                          Mina betalningar
                        </Link>
                        <Link
                          to="/foretag/meddelanden"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Mail className="w-4 h-4 mr-2" />
                          Meddelanden
                        </Link>
                        <Link
                          to="/foretag/recensioner"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Star className="w-4 h-4 mr-2" />
                          Recensioner
                        </Link>
                        <Link
                          to="/foretag/notifikationer"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Bell className="w-4 h-4 mr-2" />
                          Notifikationer
                          {unreadCount > 0 && (
                            <span className="ml-auto bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                              {unreadCount}
                            </span>
                          )}
                        </Link>
                      </>
                    )}

                    {/* Admin Section */}
                    {userProfile?.roll === 'admin' && (
                      <>
                        <div className="border-t border-gray-100 my-1"></div>
                        <div className="px-4 py-1">
                          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                            Administration
                          </p>
                        </div>

                        <Link
                          to="/admin/panel"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Settings className="w-4 h-4 mr-2" />
                          Adminpanel
                          {antalNyaBokningar > 0 && (
                            <span className="ml-auto bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                              {antalNyaBokningar}
                            </span>
                          )}
                        </Link>

                        <Link
                          to="/admin/foretag"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Building2 className="w-4 h-4 mr-2" />
                          Alla företag
                        </Link>
                        <Link
                          to="/admin/kunder"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <User className="w-4 h-4 mr-2" />
                          Alla kunder
                        </Link>
                        <Link
                          to="/admin/betalningar"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Package className="w-4 h-4 mr-2" />
                          Alla betalningar
                        </Link>

                        <Link
                          to="/admin/kategorier"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <div className="w-4 h-4 mr-2">🗂️</div>
                          Hantera kategorier
                        </Link>
                        <Link
                          to="/admin/recensioner"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Star className="w-4 h-4 mr-2" />
                          Hantera recensioner
                        </Link>
                        <Link
                          to="/admin/stripe-onboarding"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Settings className="w-4 h-4 mr-2" />
                          Stripe-koppling
                        </Link>
                      </>
                    )}

                    {/* Gäst-specifika alternativ */}
                    {isGuest && (
                      <>
                        <div className="border-t border-gray-100 my-1"></div>
                        <div className="px-4 py-1">
                          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                            Gästläge
                          </p>
                        </div>

                        <Link
                          to="/sok"
                          className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <Search className="w-4 h-4 mr-2" />
                          Sök tjänster
                        </Link>

                        <Link
                          to="/login"
                          className="flex items-center px-4 py-2 text-sm text-blue-600 hover:bg-blue-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <User className="w-4 h-4 mr-2" />
                          Logga in för att spara favoriter
                        </Link>

                        <Link
                          to="/register"
                          className="flex items-center px-4 py-2 text-sm text-green-600 hover:bg-green-50 transition-colors"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <UserPlus className="w-4 h-4 mr-2" />
                          Skapa konto
                        </Link>
                      </>
                    )}

                    <div className="border-t border-gray-100 my-1"></div>
                    <button
                      onClick={handleLogout}
                      className="flex items-center w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      {isGuest ? 'Avsluta gästläge' : 'Logga ut'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  )
}