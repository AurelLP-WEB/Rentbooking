// src/context/NavVisibilityContext.jsx
import { createContext, useContext, useState } from 'react';

const NavVisibilityContext = createContext();

export function NavVisibilityProvider({ children }) {
  const [isNavVisible, setIsNavVisible] = useState(true);

  return (
    <NavVisibilityContext.Provider value={{ isNavVisible, setIsNavVisible }}>
      {children}
    </NavVisibilityContext.Provider>
  );
}

export function useNavVisibility() {
  return useContext(NavVisibilityContext);
}
