import React, { useState } from "react";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../AuthProvider";
import { useToast } from "../context/ToastProvider";
import PropTypes from 'prop-types';
import { CreditCard, Lock } from 'lucide-react';

export default function StripeCheckout({
  foretagId,
  tjanstId,
  tjanstNamn,
  foretagsNamn,
  amount,
  date,
  tid,
  onSuccess,
  onCancel,
  stripeAccountId, // NYTT
  platformFeeAmount // NYTT
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [step, setStep] = useState(1); // 1: Info, 2: Payment, 3: Confirming
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();

  // Validation helper
  const validateBookingData = () => {
    if (!(date instanceof Date) || isNaN(date)) {
      throw new Error("Ogiltigt datum");
    }

    const today = new Date();
    const dateOnly = new Date(date.toISOString().split("T")[0]);
    const todayOnly = new Date(today.toISOString().split("T")[0]);
    
    if (dateOnly < todayOnly) {
      throw new Error("Datum kan inte vara i det förflutna");
    }

    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(tid)) {
      throw new Error("Ogiltig tid format (HH:MM)");
    }

    if (!amount || amount <= 0) {
      throw new Error("Ogiltigt belopp");
    }
  };

  const handleCheckout = async () => {
    if (loading || !stripe || !elements) return;

    setLoading(true);
    setError(null);

    try {
      // Validate all booking data
      validateBookingData();

      const cardElement = elements.getElement(CardElement);
      if (!cardElement) {
        throw new Error("Kortinformation saknas");
      }

      // Create payment method first
      const { error: paymentError, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardElement,
        billing_details: {
          name: user.displayName || user.email,
          email: user.email,
        },
      });

      if (paymentError) {
        throw new Error(paymentError.message);
      }

      // Create checkout session using Express API
      const response = await fetch('/api/payments/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`
        },
        body: JSON.stringify({
          amount,
          stripeAccountId,
          platformFeeAmount,
          currency: 'sek',
          metadata: {
            foretagId,
            foretagsNamn,
            tjanstId,
            tjanstNamn,
            datum: date.toISOString().split("T")[0],
            tid,
            paymentMethodId: paymentMethod.id,
            customerEmail: user.email,
            customerName: user.displayName || user.email,
            userId: user.uid
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Kunde inte skapa betalning');
      }

      const result = await response.json();
      const { clientSecret, paymentId: bookingId } = result.data;

      // Confirm payment
      const { error: confirmError, paymentIntent } = await stripe.confirmCardPayment(clientSecret);

      if (confirmError) {
        throw new Error(confirmError.message);
      }

      if (paymentIntent.status === 'succeeded') {
        toast.success('Betalning genomförd! Bokning bekräftad.');
        
        if (onSuccess) {
          onSuccess({ bookingId, paymentIntent });
        } else {
          navigate('/mina-bokningar');
        }
      }

    } catch (err) {
      console.error('Checkout error:', err);
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 max-w-md mx-auto">
      {/* Header */}
      <div className="text-center mb-6">
        <CreditCard className="w-12 h-12 text-purple-600 mx-auto mb-3" />
        <h3 className="text-xl font-semibold text-gray-900">
          Slutför betalning
        </h3>
        <p className="text-gray-600 mt-1">
          {tjanstNamn} hos {foretagsNamn}
        </p>
      </div>

      {/* Booking Summary */}
      <div className="bg-gray-50 rounded-lg p-4 mb-6">
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Tjänst:</span>
            <span className="font-medium">{tjanstNamn}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Datum:</span>
            <span className="font-medium">{date?.toLocaleDateString('sv-SE')}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Tid:</span>
            <span className="font-medium">{tid}</span>
          </div>
          <div className="flex justify-between border-t pt-2 mt-2">
            <span className="font-semibold">Totalt:</span>
            <span className="font-bold text-lg">{(amount / 100).toFixed(2)} kr</span>
          </div>
        </div>
      </div>

      {/* Payment Form */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Kortinformation
          </label>
          <div className="border border-gray-300 rounded-lg p-3 bg-white">
            <CardElement
              options={{
                style: {
                  base: {
                    fontSize: '16px',
                    color: '#374151',
                    '::placeholder': {
                      color: '#9CA3AF',
                    },
                  },
                },
                hidePostalCode: true,
              }}
            />
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={handleCheckout}
            disabled={loading || !stripe || !elements}
            className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center"
          >
            {loading ? (
              <div className="flex items-center">
                <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></div>
                Bearbetar betalning...
              </div>
            ) : (
              <div className="flex items-center">
                <Lock className="w-4 h-4 mr-2" />
                Betala {(amount / 100).toFixed(2)} kr
              </div>
            )}
          </button>

          {onCancel && (
            <button
              onClick={onCancel}
              disabled={loading}
              className="w-full border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium py-2 px-6 rounded-lg transition-colors"
            >
              Avbryt
            </button>
          )}
        </div>

        {/* Security Notice */}
        <div className="flex items-center justify-center text-xs text-gray-500 mt-4">
          <Lock className="w-3 h-3 mr-1" />
          Säker betalning via Stripe
        </div>
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center rounded-lg">
          <div className="text-center">
            <div className="animate-spin w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full mx-auto mb-2"></div>
            <p className="text-sm text-gray-600">Bearbetar betalning...</p>
          </div>
        </div>
      )}
    </div>
  );
}

StripeCheckout.propTypes = {
  foretagId: PropTypes.string.isRequired,
  tjanstId: PropTypes.string.isRequired,
  tjanstNamn: PropTypes.string.isRequired,
  foretagsNamn: PropTypes.string.isRequired,
  amount: PropTypes.number.isRequired, // Amount in öre (1 kr = 100 öre)
  date: PropTypes.instanceOf(Date).isRequired,
  tid: PropTypes.string.isRequired, // HH:MM format
  onSuccess: PropTypes.func,
  onCancel: PropTypes.func,
  stripeAccountId: PropTypes.string, // NYTT
  platformFeeAmount: PropTypes.number, // NYTT
};
