// Gemensam validering för formulär

// E-postvalidering
export const validateEmail = (email) => {
  if (!email?.trim()) {
    return 'E-post är obligatorisk';
  }
  if (!/\S+@\S+\.\S+/.test(email)) {
    return 'Ogiltig e-postadress';
  }
  return null;
};

// Lösenordsvalidering
export const validatePassword = (password, minLength = 6) => {
  if (!password) {
    return 'Lösenord är obligatoriskt';
  }
  if (password.length < minLength) {
    return `Lösenordet måste vara minst ${minLength} tecken`;
  }
  return null;
};

// Namnvalidering
export const validateName = (name, isCompany = false, minLength = 2) => {
  const fieldName = isCompany ? 'Företagsnamn' : 'Namn';
  
  if (!name?.trim()) {
    return `${fieldName} är obligatorisk${isCompany ? 't' : ''}`;
  }
  
  if (name.trim().length < minLength) {
    return `${fieldName}${isCompany ? 'et' : ''} måste vara minst ${minLength} tecken`;
  }
  
  if (isCompany) {
    if (!/^[a-zA-Z0-9åäöÅÄÖ .,&+\-/()'"@!?%:;]*$/.test(name.trim())) {
      return 'Företagsnamnet får innehålla bokstäver, siffror och vanliga symboler.';
    }
  } else {
    if (!/^[a-zA-ZåäöÅÄÖ\s-]+$/.test(name.trim())) {
      return 'Namnet får endast innehålla bokstäver, mellanslag och bindestreck';
    }
  }
  
  return null;
};

// Telefonnummervalidering
export const validatePhone = (phone) => {
  if (!phone?.trim()) {
    return 'Telefonnummer är obligatoriskt';
  }
  if (!/^[0-9+\-\s()]+$/.test(phone)) {
    return 'Ange ett giltigt telefonnummer';
  }
  if (phone.replace(/[^0-9]/g, '').length < 8) {
    return 'Telefonnummer måste vara minst 8 siffror';
  }
  return null;
};

// Adressvalidering
export const validateAddress = (address, minLength = 5) => {
  if (!address?.trim()) {
    return 'Adress är obligatorisk';
  }
  if (address.trim().length < minLength) {
    return `Adressen måste vara minst ${minLength} tecken`;
  }
  return null;
};

// Lösenordsstyrka
export const calculatePasswordStrength = (password) => {
  let strength = 0;
  if (password.length >= 6) strength += 20;
  if (password.length >= 10) strength += 20;
  if (/[a-z]/.test(password)) strength += 20;
  if (/[A-Z]/.test(password)) strength += 20;
  if (/[0-9]/.test(password)) strength += 10;
  if (/[^A-Za-z0-9]/.test(password)) strength += 10;
  return Math.min(strength, 100);
};

// Lösenordsbekräftelse
export const validatePasswordConfirm = (password, confirmPassword) => {
  if (!confirmPassword) {
    return 'Bekräfta lösenordet';
  }
  if (password !== confirmPassword) {
    return 'Lösenorden matchar inte';
  }
  return null;
};

// Användarvillkor
export const validateTermsAcceptance = (accepted) => {
  if (!accepted) {
    return 'Du måste acceptera användarvillkoren';
  }
  return null;
};

// Allmän textvalidering
export const validateText = (text, fieldName, required = true, minLength = 0, maxLength = Infinity) => {
  if (required && !text?.trim()) {
    return `${fieldName} är obligatorisk${fieldName.endsWith('namn') ? 't' : ''}`;
  }
  
  if (text && text.trim().length < minLength) {
    return `${fieldName} måste vara minst ${minLength} tecken`;
  }
  
  if (text && text.length > maxLength) {
    return `${fieldName} får inte vara längre än ${maxLength} tecken`;
  }
  
  return null;
};

// Sammanställd validering för vanliga formulär
export const validateLoginForm = (formData) => {
  const errors = {};
  
  const emailError = validateEmail(formData.email);
  if (emailError) errors.email = emailError;
  
  const passwordError = validatePassword(formData.password);
  if (passwordError) errors.password = passwordError;
  
  return { errors, isValid: Object.keys(errors).length === 0 };
};

export const validateRegisterForm = (formData, isCompany = false) => {
  const errors = {};
  
  const nameError = validateName(formData.namn, isCompany);
  if (nameError) errors.namn = nameError;
  
  const emailError = validateEmail(formData.email);
  if (emailError) errors.email = emailError;
  
  const passwordError = validatePassword(formData.losenord || formData.password);
  if (passwordError) errors.losenord = passwordError;
  
  const confirmError = validatePasswordConfirm(
    formData.losenord || formData.password, 
    formData.confirmPassword
  );
  if (confirmError) errors.confirmPassword = confirmError;
  
  const termsError = validateTermsAcceptance(formData.acceptTerms);
  if (termsError) errors.acceptTerms = termsError;
  
  return { errors, isValid: Object.keys(errors).length === 0 };
}; 