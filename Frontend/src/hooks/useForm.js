import { useState, useCallback, useEffect } from 'react';

// Gemensam hook för formulärhantering
export const useForm = (initialValues = {}, validationFn = null) => {
  // Huvudstatus för formuläret
  const [formState, setFormState] = useState({
    loading: false,
    submitting: false,
    hasAttempted: false,
    initialized: true
  });
  
  // Formulärdata
  const [formData, setFormData] = useState(initialValues);
  
  // UI-specifik data
  const [uiState, setUIState] = useState({
    fieldErrors: {},
    focusedField: null,
    showPassword: false,
    showConfirmPassword: false
  });

  // Hantera fältändringar
  const handleFieldChange = useCallback((field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));

    // Rensa fel för fältet om det finns
    if (uiState.fieldErrors[field]) {
      setUIState(prev => ({
        ...prev,
        fieldErrors: {
          ...prev.fieldErrors,
          [field]: null
        }
      }));
    }

    // Rensa allmänt fel när användaren börjar skriva
    if (uiState.fieldErrors.general) {
      setUIState(prev => ({
        ...prev,
        fieldErrors: {
          ...prev.fieldErrors,
          general: null
        }
      }));
    }
  }, [uiState.fieldErrors]);

  // Hantera input change event
  const handleInputChange = useCallback((e) => {
    const { name, value, type, checked } = e.target;
    const newValue = type === 'checkbox' ? checked : value;
    handleFieldChange(name, newValue);
  }, [handleFieldChange]);

  // Validera formulär
  const validateForm = useCallback(() => {
    if (!validationFn) return true;
    
    const result = validationFn(formData);
    
    if (result.errors) {
      setUIState(prev => ({ ...prev, fieldErrors: result.errors }));
    }
    
    return result.isValid;
  }, [formData, validationFn]);

  // Sätt fel manuellt
  const setFieldError = useCallback((field, error) => {
    setUIState(prev => ({
      ...prev,
      fieldErrors: {
        ...prev.fieldErrors,
        [field]: error
      }
    }));
  }, []);

  // Rensa alla fel
  const clearErrors = useCallback(() => {
    setUIState(prev => ({ ...prev, fieldErrors: {} }));
  }, []);

  // Sätt loading state
  const setLoading = useCallback((loading) => {
    setFormState(prev => ({ ...prev, loading }));
  }, []);

  // Sätt submitting state
  const setSubmitting = useCallback((submitting) => {
    setFormState(prev => ({ ...prev, submitting }));
  }, []);

  // Markera att ett försök har gjorts
  const setHasAttempted = useCallback((hasAttempted = true) => {
    setFormState(prev => ({ ...prev, hasAttempted }));
  }, []);

  // Toggle lösenordsvisning
  const togglePasswordVisibility = useCallback((field = 'showPassword') => {
    setUIState(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  }, []);

  // Hantera submit - sätter den aktuella submit funktionen
  const [submitHandler, setSubmitHandler] = useState(null);
  
  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    
    if (!submitHandler) return;
    
    setHasAttempted(true);

    if (!validateForm()) {
      return false;
    }

    setSubmitting(true);

    try {
      const result = await submitHandler(formData);
      return result;
    } catch (error) {
      // Error handling already done in submit function
    } finally {
      setSubmitting(false);
    }
  }, [formData, validateForm, setHasAttempted, setSubmitting, submitHandler]);
  
  // Funktion för att sätta submit handler
  const setOnSubmit = useCallback((onSubmitFn) => {
    setSubmitHandler(() => onSubmitFn);
  }, []);

  // Återställ formulär
  const resetForm = useCallback((newInitialValues = initialValues) => {
    setFormData(newInitialValues);
    setFormState({
      loading: false,
      submitting: false,
      hasAttempted: false,
      initialized: true
    });
    setUIState({
      fieldErrors: {},
      focusedField: null,
      showPassword: false,
      showConfirmPassword: false
    });
  }, [initialValues]);

  // Uppdatera formulärdata
  const updateFormData = useCallback((updates) => {
    setFormData(prev => ({ ...prev, ...updates }));
  }, []);

  // Sätt fokuserat fält
  const setFocusedField = useCallback((field) => {
    setUIState(prev => ({ ...prev, focusedField: field }));
  }, []);

  return {
    // State
    formData,
    formState,
    uiState,
    
    // Computed
    isSubmitting: formState.submitting,
    isLoading: formState.loading,
    hasErrors: Object.keys(uiState.fieldErrors).some(key => uiState.fieldErrors[key]),
    
    // Actions
    handleFieldChange,
    handleInputChange,
    handleSubmit,
    setOnSubmit,
    validateForm,
    setFieldError,
    clearErrors,
    setLoading,
    setSubmitting,
    setHasAttempted,
    togglePasswordVisibility,
    resetForm,
    updateFormData,
    setFocusedField
  };
};

// Specifik hook för login formulär
export const useLoginForm = (initialValues = { email: '', password: '', rememberMe: false }) => {
  return useForm(initialValues);
};

// Specifik hook för registreringsformulär
export const useRegisterForm = (initialValues = { 
  namn: '', 
  email: '', 
  losenord: '', 
  confirmPassword: '', 
  acceptTerms: false, 
  roll: 'kund' 
}) => {
  return useForm(initialValues);
}; 