import React, { createContext, useReducer, useContext, useEffect, useMemo } from 'react';
// import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase"; // asigură-te că importul e corect
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';

const KundvagnContext = createContext();

// Constants för cart management
const CART_STORAGE_KEY = 'bokarent-cart';
const MAX_CART_ITEMS = 50; // Säkerhetsgräns

// Enhanced initial state med localStorage och error handling
const getInitialCartState = () => {
  if (typeof window === 'undefined') return []; // SSR safety
  
  try {
    const savedCart = localStorage.getItem(CART_STORAGE_KEY);
    if (!savedCart) return [];
    
    const parsedCart = JSON.parse(savedCart);
    
    // Validate cart structure
    if (!Array.isArray(parsedCart)) {
      console.warn('Invalid cart format in localStorage, resetting...');
      localStorage.removeItem(CART_STORAGE_KEY);
      return [];
    }
    
    // Filter out expired bookings (optional)
    const now = new Date();
    const validItems = parsedCart.filter(item => {
      if (!item.valdTid?.datum) return true;
      
      const bookingDate = new Date(item.valdTid.datum);
      return bookingDate >= now;
    });
    
    // If we filtered out items, update localStorage
    if (validItems.length !== parsedCart.length) {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(validItems));
    }
    
    return validItems;
  } catch (error) {
    console.error('Error loading cart from localStorage:', error);
    // Clear corrupted localStorage
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch (clearError) {
      console.error('Error clearing corrupted cart:', clearError);
    }
    return [];
  }
};

// Enhanced cart reducer med validation och error handling
function cartReducer(state, action) {
  switch (action.type) {
    case 'ADD_ITEM': {
  // Validate payload
  if (!action.payload || !action.payload.id) {
    console.error('Invalid item payload for ADD_ITEM');
    return state;
  }
  
  // Check cart size limit
  if (state.length >= MAX_CART_ITEMS) {
    console.warn('Cart is full, cannot add more items');
    return state;
  }
  
  // Enhanced duplicate prevention
  const isDuplicate = state.some(item => 
    item.id === action.payload.id &&
    item.valdTid?.datum === action.payload.valdTid?.datum &&
    item.valdTid?.tid === action.payload.valdTid?.tid &&
    item.foretagId === action.payload.foretagId
  );
  
  if (isDuplicate) {
    console.info('Item already in cart, skipping duplicate');
    return state;
  }
  
  // Create enhanced cart item
  // Create enhanced cart item with email fallback
  const newItem = {
  ...action.payload,
  foretagsEmail: action.payload.foretagsEmail && action.payload.foretagsEmail.includes('@')
  ? action.payload.foretagsEmail
  : "no-email@bokarent.se",

  cartId: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
  addedAt: new Date().toISOString(),
  quantity: action.payload.quantity || 1,
  originalPrice: action.payload.pris,
  finalPrice: action.payload.rabatt 
    ? action.payload.pris * (1 - action.payload.rabatt / 100)
    : action.payload.pris
};


  return [...state, newItem];
}


    case 'REMOVE_ITEM': {
      if (typeof action.index !== 'number' || action.index < 0 || action.index >= state.length) {
        console.error('Invalid index for REMOVE_ITEM:', action.index);
        return state;
      }
      return state.filter((_, idx) => idx !== action.index);
    }

    case 'REMOVE_BY_ID': {
      if (!action.cartId) {
        console.error('Missing cartId for REMOVE_BY_ID');
        return state;
      }
      return state.filter(item => item.cartId !== action.cartId);
    }

    case 'UPDATE_ITEM': {
      if (typeof action.index !== 'number' || !action.updates) {
        console.error('Invalid parameters for UPDATE_ITEM');
        return state;
      }
      
      return state.map((item, index) =>
        index === action.index 
          ? { 
              ...item, 
              ...action.updates,
              updatedAt: new Date().toISOString() // Track updates
            } 
          : item
      );
    }

    case 'UPDATE_QUANTITY': {
      const { cartId, quantity } = action;
      if (!cartId || quantity < 1) {
        console.error('Invalid parameters for UPDATE_QUANTITY');
        return state;
      }
      
      return state.map(item =>
        item.cartId === cartId
          ? { 
              ...item, 
              quantity: Math.min(quantity, 10), // Max 10 av samma tjänst
              updatedAt: new Date().toISOString()
            }
          : item
      );
    }

    case 'CLEAR_CART':
      return [];

    case 'LOAD_CART': {
      const payload = action.payload || [];
      return Array.isArray(payload) ? payload : [];
    }

    case 'APPLY_DISCOUNT': {
      const { cartId, discountPercent } = action;
      return state.map(item =>
        item.cartId === cartId
          ? {
              ...item,
              appliedDiscount: discountPercent,
              finalPrice: item.originalPrice * (1 - discountPercent / 100),
              updatedAt: new Date().toISOString()
            }
          : item
      );
    }

    default:
      console.warn('Unknown cart action type:', action.type);
      return state;
  }
}

// Enhanced Provider med optimizations
export function KundvagnProvider({ children }) {
  const [cart, dispatch] = useReducer(cartReducer, [], getInitialCartState);

  // Optimized localStorage persistence med debouncing
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const timeoutId = setTimeout(() => {
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
      } catch (error) {
        console.error('Error saving cart to localStorage:', error);
        
        // Handle quota exceeded error
        if (error.name === 'QuotaExceededError') {
          // Clear old data or show user notification
          console.warn('LocalStorage quota exceeded, clearing cart...');
          dispatch({ type: 'CLEAR_CART' });
        }
      }
    }, 100); // 100ms debounce

    return () => clearTimeout(timeoutId);
  }, [cart]);

  // Memoized context value to prevent unnecessary re-renders
  const contextValue = useMemo(() => {
   
const addItem = async (item) => {
  if (!item || !item.id) {
    console.error("Invalid item for addItem:", item);
    return false;
  }

  let foretagsEmail = null;

  // 📨 Ia emailul firmei din Firestore
  if (item.foretagsID) {
    try {
      const profilRef = doc(db, "foretagsProfil", item.foretagsID);
      const profilSnap = await getDoc(profilRef);

      if (profilSnap.exists()) {
        const data = profilSnap.data();
        foretagsEmail = data.email || null;
        console.log("📧 Email firma gasit:", foretagsEmail);
      } else {
        console.warn("⚠️ foretagsProfil nu exista pentru ID:", item.foretagsID);
      }
    } catch (err) {
      console.error("Fel vid hämtning av foretagsEmail:", err);
    }
  } else {
    console.warn("⚠️ Item fara foretagsID:", item);
  }

  const itemWithEmail = {
    ...item,
    foretagsEmail: foretagsEmail || "no-email@bokarent.se",
  };

  console.log("🛒 Item trimis spre cart:", itemWithEmail);

  dispatch({ type: "ADD_ITEM", payload: itemWithEmail });

  return true;
};





    const removeItem = (index) => {
      dispatch({ type: 'REMOVE_ITEM', index });
    };

    const removeById = (cartId) => {
      dispatch({ type: 'REMOVE_BY_ID', cartId });
    };

    const updateItem = (index, updates) => {
      dispatch({ type: 'UPDATE_ITEM', index, updates });
    };

    const updateQuantity = (cartId, quantity) => {
      dispatch({ type: 'UPDATE_QUANTITY', cartId, quantity });
    };

    const clearCart = () => {
      dispatch({ type: 'CLEAR_CART' });
    };

    const applyDiscount = (cartId, discountPercent) => {
      dispatch({ type: 'APPLY_DISCOUNT', cartId, discountPercent });
    };

    const removeMultiple = (cartIds) => {
      cartIds.forEach(cartId => {
        dispatch({ type: 'REMOVE_BY_ID', cartId });
      });
    };

    const isInCart = (serviceId, valdTid) => {
      return cart.some(item => 
        item.id === serviceId && 
        item.valdTid?.datum === valdTid?.datum &&
        item.valdTid?.tid === valdTid?.tid
      );
    };

    const getItemByCartId = (cartId) => {
      return cart.find(item => item.cartId === cartId);
    };

    const getItemsByCompany = (foretagId) => {
      return cart.filter(item => item.foretagId === foretagId);
    };

    return {
      items: cart,
      addItem,
      removeItem,
      removeById,
      updateItem,
      updateQuantity,
      clearCart,
      applyDiscount,
      removeMultiple,
      isInCart,
      getItemByCartId,
      getItemsByCompany,
      // Computed values
      totalItems: cart.length,
      totalPrice: cart.reduce((sum, item) => sum + (item.finalPrice || item.pris || 0) * (item.quantity || 1), 0),
      isEmpty: cart.length === 0,
      hasItems: cart.length > 0
    };
  }, [cart]);

  return (
    <KundvagnContext.Provider value={contextValue}>
      {children}
    </KundvagnContext.Provider>
  );
}

// Enhanced hook med alla funktioner
export function useKundvagn() {
  const context = useContext(KundvagnContext);
  if (!context) {
    throw new Error('useKundvagn måste användas inom en KundvagnProvider');
  }
  return context;
}

// Cart stats hook för CartBadge och andra komponenter
export const useCartStats = () => {
  const { items } = useKundvagn();
  
  return useMemo(() => {
    const itemCount = items.reduce((sum, item) => sum + (item.quantity || 1), 0);
    const totalPrice = items.reduce((sum, item) => sum + (item.finalPrice || item.pris || 0) * (item.quantity || 1), 0);
    const originalTotalPrice = items.reduce((sum, item) => sum + (item.originalPrice || item.pris || 0) * (item.quantity || 1), 0);
    const totalSavings = originalTotalPrice - totalPrice;
    
    return {
      itemCount,
      uniqueItemCount: items.length,
      totalPrice,
      originalTotalPrice,
      totalSavings,
      isEmpty: items.length === 0,
      hasDiscounts: totalSavings > 0,
      averageItemPrice: items.length > 0 ? totalPrice / itemCount : 0
    };
  }, [items]);
};

// Cart actions hook för optimerad prestanda
export const useCartActions = () => {
  const context = useKundvagn();
  
  return useMemo(() => ({
    addItem: context.addItem,
    removeItem: context.removeItem,
    removeById: context.removeById,
    updateItem: context.updateItem,
    updateQuantity: context.updateQuantity,
    clearCart: context.clearCart,
    applyDiscount: context.applyDiscount,
    removeMultiple: context.removeMultiple
  }), [context]);
};

// Cart validation hook
export const useCartValidation = () => {
  const { items, isEmpty } = useKundvagn();
  
  return useMemo(() => {
    const hasValidItems = items.every(item => 
      item.id && 
      item.pris && 
      item.pris > 0 &&
      item.valdTid?.datum
    );
    
    const hasValidDates = items.every(item => {
      if (!item.valdTid?.datum) return false;
      const bookingDate = new Date(item.valdTid.datum);
      return bookingDate >= new Date();
    });
    
    return {
      isValid: hasValidItems && hasValidDates && !isEmpty,
      hasValidItems,
      hasValidDates,
      errors: {
        invalidItems: !hasValidItems,
        pastDates: !hasValidDates,
        emptyCart: isEmpty
      }
    };
  }, [items, isEmpty]);
};

// Utility exports
export const cartConstants = {
  MAX_CART_ITEMS,
  CART_STORAGE_KEY
};

export default KundvagnContext;
