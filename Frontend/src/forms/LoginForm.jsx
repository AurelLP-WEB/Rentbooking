// src/pages/LoginForm.jsx

import React, { useState, useEffect, useCallback } from "react";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { auth, db } from "../firebase";
import { doc, getDoc } from "firebase/firestore";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useToast } from "../context/ToastProvider";
import { useForm } from "../hooks/useForm";
import { validateLoginForm } from "../utils/formValidation";
import { getErrorMessage } from "../utils/errorMessages";
import {
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  Loader,
  Shield,
  Mail,
} from "lucide-react";

export default function LoginForm(props) {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const isAdminLogin =
    new URLSearchParams(location.search).get("admin") === "true";
  const companyOnly = props.companyOnly ?? location.state?.companyOnly ?? false;

  // Form state
  const {
    formData,
    uiState,
    isSubmitting,
    handleFieldChange,
    handleInputChange,
    handleSubmit,
    setOnSubmit,
    togglePasswordVisibility,
    setFieldError,
  } = useForm(
    {
      email: "",
      password: "",
      rememberMe: false,
    },
    validateLoginForm
  );

  // =====================================
  // 🔑 LOGIN LOGIC — CU TERMENI OBLIGATORI
  // =====================================
  const onSubmitLogin = useCallback(
    async (formData) => {
      try {
        // 1) Autentificare Firebase
        const userCredential = await signInWithEmailAndPassword(
          auth,
          formData.email.trim(),
          formData.password
        );
        const uid = userCredential.user.uid;

        // 2) Luăm user din Firestore
        const userDoc = await getDoc(doc(db, "users", uid));
        const userData = userDoc.exists() ? userDoc.data() : {};

        // 3) Dacă termsAccepted este false / lipsă → trimitem la contract
        if (!userData.termsAccepted) {
          toast.info("Du måste godkänna villkoren först.");
          navigate("/client-contract", { replace: true });
          return; // STOP LOGIN
        }

        // 4) Verificare OTP pentru företag
        const verificationDoc = await getDoc(doc(db, "verifications", uid));

        if (verificationDoc.exists() && userData.roll === "foretag") {
          toast.info("Du behöver verifiera ditt konto med OTP");
          navigate("/verify", {
            state: {
              email: formData.email.trim(),
              from: location.state?.from,
            },
          });
          return;
        }

        // 5) Verificare roluri
        const isAdmin = userData.roll === "admin";
        const isCompany = userData.roll === "foretag";
        const isCustomer = userData.roll === "kund";
        const isCompanyLogin =
          companyOnly || window.location.pathname.includes("foretag-auth");
        const isCustomerLogin = !isCompanyLogin;

        if (isAdminLogin && userData.roll !== "admin") {
          toast.error("Endast admin kan logga in här.");
          await signOut(auth);
          return;
        }
        if (isCustomerLogin && !isCustomer && !isAdmin) {
          toast.error("Endast kundkonton kan logga in här.");
          await signOut(auth);
          return;
        }

        // 6) Remember me
        if (formData.rememberMe) {
          localStorage.setItem("rememberUser", formData.email.trim());
        } else {
          localStorage.removeItem("rememberUser");
        }

        // 7) Redirect după rol
        if (isAdmin) {
          toast.success("Välkommen tillbaka!");
          navigate("/admin/panel", { replace: true });
        } else if (isCompany) {
          toast.success("Välkommen tillbaka!");
          navigate("/foretag/panel", { replace: true });
        } else if (isCustomer) {
          toast.success("Välkommen tillbaka!");
          navigate("/katalog", { replace: true });
        } else {
          toast.info("Du är inloggad, men vi kunde inte avgöra din roll.");
          navigate("/", { replace: true });
        }

        window.scrollTo(0, 0); // Reset scroll position
      } catch (error) {
        console.error("Inloggningsfel:", error);
        const errorMessage = getErrorMessage(error);
        toast.error(errorMessage);
        setFieldError("general", errorMessage);
        throw error;
      }
    },
    [
      navigate,
      toast,
      location.state?.from,
      formData.rememberMe,
      isAdminLogin,
      companyOnly,
      setFieldError,
    ]
  );

  // Stabilim handler-ul submit
  useEffect(() => {
    setOnSubmit(onSubmitLogin);
  }, [setOnSubmit, onSubmitLogin]);

  // Autocomplete email dacă a fost remember
  useEffect(() => {
    const rememberedEmail = localStorage.getItem("rememberUser");
    if (rememberedEmail) {
      handleFieldChange("email", rememberedEmail);
      handleFieldChange("rememberMe", true);
    }
  }, [handleFieldChange]);

  // ========================
  //  UI DISPLAY
  // ========================
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center px-4 py-8">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-10 border border-gray-100">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Välkommen tillbaka
          </h1>
          <p className="text-gray-600">Logga in på ditt BokaRent-konto</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* EMAIL */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              E-postadress *
            </label>
            <div className="relative">
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className={`w-full p-4 border-2 rounded-xl transition-all duration-200 pl-12 ${
                  uiState.fieldErrors.email
                    ? "border-red-400 bg-red-50"
                    : "border-gray-200"
                }`}
                placeholder="din@email.se"
                disabled={isSubmitting}
                autoComplete="email"
              />
              <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            </div>
          </div>

          {/* PASSWORD */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Lösenord *
            </label>
            <div className="relative">
              <input
                type={uiState.showPassword ? "text" : "password"}
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                disabled={isSubmitting}
                className="w-full p-4 border-2 rounded-xl pl-12 pr-12"
                placeholder="••••••••"
              />
              <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <button
                type="button"
                onClick={togglePasswordVisibility}
                className="absolute right-4 top-1/2 transform -translate-y-1/2"
              >
                {uiState.showPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>

          {/* SUBMIT BUTTON */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-blue-600 text-white py-4 rounded-xl"
          >
            {isSubmitting ? (
              <div className="flex items-center justify-center gap-2">
                <Loader className="animate-spin" /> Loggar in...
              </div>
            ) : (
              <>
                Logga in <ArrowRight className="w-5 h-5 ml-2" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

