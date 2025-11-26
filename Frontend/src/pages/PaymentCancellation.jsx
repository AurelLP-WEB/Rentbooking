import React, { useState, useEffect } from "react";
import { FiAlertCircle, FiHome, FiPhoneCall } from "react-icons/fi";
import { format } from "date-fns";
import { useNavigate, useLocation } from "react-router-dom";

const PaymentCancellation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const sessionId = query.get("session_id"); // Stripe trimite ?session_id=xxx

    if (!sessionId) {
      setError("Ingen session hittades");
      setIsLoading(false);
      return;
    }

    fetch(`/api/payments/session/${sessionId}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) {
          setError(data.error);
        } else {
          setSession(data);
        }
        setIsLoading(false);
      })
      .catch(err => {
        setError("Kunde inte hämta transaktionsdetaljer");
        setIsLoading(false);
      });
  }, [location.search]);

  if (isLoading) return <p>Laddar...</p>;

  if (error) {
    return (
      <div className="text-center text-red-600">
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full">
        <div className="text-red-400 flex justify-center mb-6 animate-bounce">
          <FiAlertCircle className="w-16 h-16" />
        </div>

        <h1 className="text-2xl font-bold text-center text-gray-800 mb-2">
          Betalningen avbröts
        </h1>
        <p className="text-gray-600 text-center mb-8">
          Din betalning har avbrutits.
        </p>

        {session && (
          <div className="bg-gray-50 rounded-lg p-6 mb-8">
            <h2 className="text-lg font-semibold text-gray-700 mb-4">
              Transaktionsdetaljer
            </h2>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">Belopp</span>
                <span className="font-medium">
                  {session.amount_total / 100} {session.currency.toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Session ID</span>
                <span className="font-medium">{session.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Tidpunkt</span>
                <span className="font-medium">
                  {format(new Date(session.created * 1000), "PPpp")}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentCancellation;

