import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useKundvagn } from "../context/KundvagnContext";
import { useToast } from "../context/ToastProvider";
import { useAuth } from "../AuthProvider";
import LoadingSpinner from "../components/LoadingSpinner";
import {
  ArrowLeft,
  ShoppingCart,
  AlertCircle,
  Calendar,
  Clock,
  Building,
  CreditCard,
} from "lucide-react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { skickaBokningsmail } from "../utils/emailService";

const formatPrice = (price) =>
  new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);

const formatDate = (dateString) => {
  if (!dateString) return "Ej valt";
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString("sv-SE", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return dateString;
  }
};

const formatTime = (timeString) =>
  timeString ? timeString.slice(0, 5) : "Ej valt";

const generateBookingId = () =>
  `BR-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

export default function BetalningPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isGuest, disableGuestMode } = useAuth();
  const { items: cartItems, totalPrice: cartTotalPrice, clearCart } =
    useKundvagn();
  const { addToast } = useToast();

  const fromCart = location.state?.fromCart;
  const stateItems = location.state?.items;
  const stateTotalPrice = location.state?.totalPrice;

  const items = useMemo(() => stateItems || cartItems, [stateItems, cartItems]);

  const totalPrice = useMemo(() => {
    const calculatedTotal = items.reduce((sum, item) => {
      const itemPrice = Number(item.finalPrice || item.pris || 0);
      const quantity = Number(item.quantity || 1);
      return sum + itemPrice * quantity;
    }, 0);
    return items.length > 0
      ? calculatedTotal
      : stateTotalPrice || cartTotalPrice || 0;
  }, [items, stateTotalPrice, cartTotalPrice]);

  const [betalmetod, setBetalmetod] = useState("kort");
  const [kommentar, setKommentar] = useState("");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (isGuest) {
      addToast(
        "Du måste logga in eller registrera dig för att slutföra betalningen",
        "warning"
      );
      sessionStorage.setItem("payment_return_url", window.location.pathname);
      sessionStorage.setItem("payment_state", JSON.stringify(location.state));
      disableGuestMode();
      navigate("/login", {
        state: {
          from: "/betalning",
          returnUrl: window.location.pathname,
          message: "Logga in för att slutföra din betalning",
        },
      });
    }
  }, [isGuest, navigate, addToast, disableGuestMode, location.state]);

  const itemsWithMissingTime = useMemo(
    () => items.filter((item) => !item.valdTid?.datum || !item.valdTid?.tid),
    [items]
  );

  const canProceed = items.length > 0;

  // 👉 Stripe Checkout integration
  const handleStripeCheckout = async () => {
    try {
      setProcessing(true);
      const response = await fetch(
        "http://localhost:3001/api/payments/create-checkout-session",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: items.map((item) => ({
              name: item.titel,
              amount: item.finalPrice || item.pris,
              quantity: item.quantity || 1,
            })),
            total: totalPrice,
            userEmail: user?.email || "guest@example.com",
          }),
        }
      );

      const data = await response.json();
      if (data.url) {
        window.location.href = data.url; // Redirect către Stripe Checkout
      } else {
        throw new Error("Stripe session not created");
      }
    } catch (err) {
      console.error("Checkout error:", err);
      addToast("Ett fel uppstod vid betalningen.", "error");
      setProcessing(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <ShoppingCart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Inga tjänster att betala för
          </h2>
          <p className="text-gray-600 mb-6">
            Lägg till tjänster i kundvagnen först
          </p>
          <button
            onClick={() => navigate("/katalog")}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Bläddra tjänster
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="mb-8">
          <button
            onClick={() => (fromCart ? navigate("/kundvagn") : navigate(-1))}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-6 transition-colors p-3 -ml-3 rounded-xl hover:bg-white hover:shadow-md"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            {fromCart ? "Tillbaka till kundvagn" : "Tillbaka"}
          </button>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Betalning</h1>
          <p className="text-gray-600 text-lg">
            Välj betalningsmetod och slutför din bokning
          </p>
        </div>

        {/* Warning */}
        {itemsWithMissingTime.length > 0 && (
          <div className="mb-8 p-4 bg-yellow-50 border-l-4 border-yellow-400 rounded-lg">
            <div className="flex items-start">
              <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-yellow-800">
                  Vissa tjänster saknar bokad tid
                </h3>
                <p className="text-yellow-700 text-sm mt-1">
                  Gå tillbaka till kundvagnen och lägg till tider för bästa
                  upplevelse.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-8">
          {/* Stânga: detalii booking */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                <ShoppingCart className="w-5 h-5 mr-2 text-blue-600" />
                Bokningsöversikt
              </h2>
              <div className="space-y-4">
                {items.map((item, index) => (
                  <div
                    key={item.cartId || item.id || index}
                    className="border-b border-gray-100 pb-4 last:border-b-0"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-gray-900">
                        {item.titel}
                      </h3>
                      <span className="font-bold text-blue-600">
                        {formatPrice(item.finalPrice || item.pris || 0)}
                      </span>
                    </div>
                    <div className="flex items-center text-sm text-gray-600 mb-2">
                      <Building className="w-4 h-4 mr-1" />
                      <span>{item.foretagsNamn}</span>
                    </div>
                    {item.valdTid && (
                      <div className="flex items-center gap-4 text-sm text-blue-600">
                        <div className="flex items-center">
                          <Calendar className="w-4 h-4 mr-1" />
                          <span>{formatDate(item.valdTid.datum)}</span>
                        </div>
                        <div className="flex items-center">
                          <Clock className="w-4 h-4 mr-1" />
                          <span>{formatTime(item.valdTid.tid)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="border-t pt-4 mt-4 space-y-3">
                <div className="space-y-2">
                  <div className="flex justify-between text-gray-700">
                    <span>Subtotal (exkl. moms):</span>
                    <span>{formatPrice(Math.round(totalPrice / 1.25))}</span>
                  </div>
                  <div className="flex justify-between text-gray-700">
                    <span>Moms (25%):</span>
                    <span>
                      {formatPrice(
                        Math.round(totalPrice - totalPrice / 1.25)
                      )}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center border-t pt-3">
                  <span className="text-lg font-semibold text-gray-900">
                    Totalt att betala:
                  </span>
                  <span className="text-xl font-bold text-blue-600">
                    {formatPrice(totalPrice)}
                  </span>
                </div>
                <div className="text-sm text-gray-600">
                  Inklusive moms och avgifter
                </div>
              </div>
            </div>

            {/* Kommentar */}
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Meddelande till företaget (valfritt)
              </h3>
              <textarea
                value={kommentar}
                onChange={(e) => setKommentar(e.target.value)}
                placeholder="Skriv ett meddelande..."
                className="w-full p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                rows={4}
                maxLength={500}
              />
              <p className="text-sm text-gray-500 mt-2">
                {kommentar.length}/500 tecken
              </p>
            </div>

            {/* Metodă plată */}
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Välj betalningsmetod
              </h3>
              <div className="space-y-3">
                <label className="flex items-center p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="betalmetod"
                    value="kort"
                    checked={betalmetod === "kort"}
                    onChange={(e) => setBetalmetod(e.target.value)}
                    className="mr-3"
                  />
                  <CreditCard className="w-5 h-5 mr-2 text-gray-600" />
                  <span>Kort (Visa, Mastercard)</span>
                </label>

                <label className="flex items-center p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="betalmetod"
                    value="swish"
                    checked={betalmetod === "swish"}
                    onChange={(e) => setBetalmetod(e.target.value)}
                    className="mr-3"
                  />
                  <span className="w-5 h-5 mr-2 bg-[#1DB4A2] rounded text-white text-xs flex items-center justify-center font-bold">
                    S
                  </span>
                  <span>Swish</span>
                </label>

                <label className="flex items-center p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="betalmetod"
                    value="plats"
                    checked={betalmetod === "plats"}
                    onChange={(e) => setBetalmetod(e.target.value)}
                    className="mr-3"
                  />
                  <span className="w-5 h-5 mr-2 text-gray-600">💰</span>
                  <span>Betala på plats</span>
                </label>
              </div>
            </div>
          </div>

          {/* Dreapta: Stripe Checkout */}
          <div>
            {processing ? (
              <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
                <LoadingSpinner size="large" />
                <div className="mt-4 space-y-2">
                  <p className="text-lg font-medium text-gray-900">
                    Slutför bokning...
                  </p>
                  <p className="text-gray-600">
                    Detta kan ta några sekunder
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-lg overflow-hidden p-6">
                {betalmetod === "kort" ? (
                  <button
                    onClick={handleStripeCheckout}
                    disabled={!canProceed}
                    className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                  >
                    Betala med kort
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      addToast("Betalmetod ej implementerad ännu", "info")
                    }
                    className="w-full py-3 bg-gray-300 text-gray-600 rounded-lg cursor-not-allowed"
                  >
                    Välj kortbetalning
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
