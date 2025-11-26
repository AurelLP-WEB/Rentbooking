import React, { useState, useEffect } from "react";
import { FaCircleCheck, FaCreditCard, FaCartShopping, FaChevronUp } from "react-icons/fa6";
import { useSearchParams } from "react-router-dom";

const PaymentSuccessPage = () => {
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");

  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (sessionId) {
      fetch(`http://localhost:3001/api/payments/session/${sessionId}`)
        .then(res => res.json())
        .then(data => {
          setSession(data);
          setLoading(false);
        })
        .catch(err => {
          console.error("Error fetching session:", err);
          setLoading(false);
        });
    }
  }, [sessionId]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-100 to-blue-100 p-4 sm:p-6 md:p-8 lg:p-12">
      <div className="max-w-3xl mx-auto bg-white rounded-lg shadow-xl overflow-hidden">
        <div className="bg-green-500 p-6 sm:p-8 text-white text-center">
          <FaCircleCheck className="text-6xl sm:text-7xl md:text-8xl mx-auto mb-4 animate-bounce" />
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-2">
            Betalningen lyckades!
          </h1>
          <p className="text-lg sm:text-xl opacity-90">
            Din transaktion har behandlats framgångsrikt.
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {loading ? (
            <p className="text-center">Hämtar transaktionsdetaljer...</p>
          ) : session ? (
            <div className="mb-6">
              <h2 className="text-2xl font-semibold mb-4">Transaktionsdetaljer</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-gray-100 p-4 rounded-lg">
                  <p className="text-gray-600">Betalat belopp</p>
                  <p className="text-2xl font-bold">
                    {(session.amount_total / 100).toFixed(2)} {session.currency.toUpperCase()}
                  </p>
                </div>
                <div className="bg-gray-100 p-4 rounded-lg">
                  <p className="text-gray-600">Betalningsmetod</p>
                  <p className="text-2xl font-bold flex items-center">
                    <FaCreditCard className="mr-2" /> Kortbetalning
                  </p>
                </div>
                <div className="bg-gray-100 p-4 rounded-lg sm:col-span-2">
                  <p className="text-gray-600">Transaktions-ID</p>
                  <p className="text-xl font-mono">{session.id}</p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-center text-red-500">Kunde inte hämta transaktionsdetaljer.</p>
          )}

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-3 px-6 rounded-full transition duration-300 ease-in-out transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50"
              onClick={() => console.log("Visa beställning")}
            >
              Visa beställning
            </button>
            <button
              className="bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-6 rounded-full transition duration-300 ease-in-out transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 flex items-center justify-center"
              onClick={() => console.log("Fortsätt handla")}
            >
              <FaCartShopping className="mr-2" /> Fortsätt handla
            </button>
          </div>
        </div>

        <div className="bg-gray-100 p-6 sm:p-8">
          <h3 className="text-xl font-semibold mb-4">Vad händer nu?</h3>
          <ul className="list-disc pl-5 space-y-2">
            <li>Du kommer snart att få en bekräftelse via e-post.</li>
            <li>Din beställning behandlas och skickas inom 1–3 arbetsdagar.</li>
            <li>Följ din beställning i ditt konto.</li>
          </ul>
        </div>
      </div>

      <div className="mt-8 text-center">
        <img
          src="https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?ixlib=rb-4.0.3&auto=format&fit=crop&w=1470&q=80"
          alt="Nöjd kund"
          className="w-full max-w-md mx-auto rounded-lg shadow-lg"
        />
      </div>

      {showBackToTop && (
        <button
          className="fixed bottom-4 right-4 bg-blue-500 text-white p-2 rounded-full shadow-lg hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 transition duration-300 ease-in-out"
          onClick={scrollToTop}
          aria-label="Tillbaka upp"
        >
          <FaChevronUp />
        </button>
      )}
    </div>
  );
};

export default PaymentSuccessPage;


