import React, { useMemo, useEffect } from 'react';
import PropTypes from 'prop-types';
import Header from './Header';
import Footer from './Footer';
import CartSidebar from './CartSidebar';
import DebugInfo from './DebugInfo';
import BottomNav from './BottomNav';
import { useAuth } from '../AuthProvider';

const Layout = React.memo(function Layout({ 
  children, 
  className = '', 
  showFooter = true,
  title,
  containerSize = 'lg'
}) {
  const { userProfile, isGuest } = useAuth();

  // Global scroll-reset för alla sidor
  useEffect(() => {
    // Tvinga scroll till toppen när komponenten mountas
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    
    // Extra säkerhetsåtgärd
    const timer = setTimeout(() => {
      window.scrollTo(0, 0);
    }, 100);
    
    return () => clearTimeout(timer);
  }, []);

  const containerClasses = {
    sm: 'max-w-2xl',
    md: 'max-w-4xl', 
    lg: 'max-w-6xl',
    xl: 'max-w-7xl',
    full: 'max-w-full'
  };

  // Memoize user role check to prevent unnecessary re-renders
  const shouldShowBottomNav = useMemo(() => {
    return !isGuest && userProfile?.roll === 'kund';
  }, [userProfile?.roll, isGuest]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      
      {/* Page Title */}
      {title && (
        <div className="bg-white border-b">
          <div className={`${containerClasses[containerSize]} mx-auto px-4 py-6`}>
            <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
          </div>
        </div>
      )}
      
      <main className={`flex-1 ${containerClasses[containerSize]} mx-auto w-full px-4 py-6 ${className}`}>
        {children}
      </main>
      
      {/* Visa BottomNav endast för kund */}
      {shouldShowBottomNav && <BottomNav />}
      {showFooter && <Footer />}
      
      {/* Cart sidebar kan användas med nya components */}
              <CartSidebar />
      
      {/* Debug component for development */}
      {/* <DebugInfo /> */}
    </div>
  );
});

Layout.propTypes = {
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
  showFooter: PropTypes.bool,
  title: PropTypes.string,
  containerSize: PropTypes.oneOf(['sm', 'md', 'lg', 'xl', 'full']),
};

export default Layout;