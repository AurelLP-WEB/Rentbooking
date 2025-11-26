// src/pages/ClientContract.jsx (sau unde îl ții tu)

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, updateDoc } from "firebase/firestore";
import { auth, db } from "../../firebase";

export default function ClientContract() {
  const [decision, setDecision] = useState(null); // "accepted" | "rejected" | null
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleAccept = async () => {
    try {
      setLoading(true);
      const user = auth.currentUser;

      // dacă userul e logat, salvăm în Firestore că a acceptat termenii
      if (user) {
        const userRef = doc(db, "users", user.uid);
        await updateDoc(userRef, { termsAccepted: true });
      }

      setDecision("accepted");

      // după un mic delay îl trimitem înapoi în app (ex: pagina principală / katalog)
      setTimeout(() => {
        navigate("/"); // sau "/katalog" dacă vrei direct acolo
      }, 1500);
    } catch (err) {
      console.error("Eroare la salvarea termsAccepted:", err);
      setLoading(false);
      setDecision(null);
      alert("Ett fel uppstod när villkoren skulle sparas. Försök igen.");
    }
  };

  const handleReject = async () => {
    setDecision("rejected");
    try {
      await auth.signOut();
    } catch (err) {
      console.error("Eroare la signOut:", err);
    }
    // îl ducem la login sau pagina de start pentru neautentificați
    setTimeout(() => {
      navigate("/login"); // adaptează la ruta ta de login
    }, 1500);
  };

  return (
    <div style={{ marginTop: "50px", textAlign: "center" }}>
      <hr style={{ marginBottom: "30px", border: "1px solid #e5e7eb" }} />
      <h2
        style={{
          fontSize: "20px",
          fontWeight: "bold",
          marginBottom: "10px",
        }}
      >
        🧾 Villkor för kunder på BokaRent
      </h2>

      <p
        style={{
          maxWidth: "700px",
          margin: "10px auto",
          lineHeight: "1.6",
          textAlign: "left",
        }}
      >
        Genom att boka tjänster via BokaRent godkänner du följande:
        <br />
        <br />
        BokaRent är en digital plattform som förmedlar kontakt mellan kunder och
        tjänsteföretag.
        <br />
        BokaRent är inte part i avtalet mellan kunden och företaget som utför
        tjänsten.
        <br />
        Betalningar sker via Stripe eller motsvarande betaltjänst, och BokaRent
        tar ut en serviceavgift vid behov.
        <br />
        All kommunikation, utförande, reklamation och återbetalning hanteras
        direkt mellan kunden och företaget.
        <br />
        BokaRent ansvarar inte för företagets arbete, förseningar, skador eller
        bristande kvalitet.
        <br />
        Personuppgifter hanteras enligt GDPR och används endast för bokning,
        betalning och kommunikation.
        <br />
        Genom att boka via plattformen accepterar du dessa villkor och
        bekräftar att du har läst hur dina uppgifter behandlas.
        <br />
        <br />
        Genom att trycka på <strong>“Godkänn”</strong> bekräftar du att du har
        läst och accepterar dessa villkor samt de fullständiga
        användarvillkoren på{" "}
        <a
          href="/pdf/villkor_kund.pdf"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "#007BFF", textDecoration: "underline" }}
        >
          Villkor för kunder (PDF)
        </a>
        .
      </p>

      {decision === null && (
        <div style={{ marginTop: "20px" }}>
          <button
            onClick={handleAccept}
            disabled={loading}
            style={{
              backgroundColor: "#22c55e",
              color: "white",
              border: "none",
              padding: "10px 20px",
              borderRadius: "8px",
              cursor: loading ? "not-allowed" : "pointer",
              marginRight: "10px",
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? "Sparar..." : "Godkänn"}
          </button>
          <button
            onClick={handleReject}
            disabled={loading}
            style={{
              backgroundColor: "#ef4444",
              color: "white",
              border: "none",
              padding: "10px 20px",
              borderRadius: "8px",
              cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.7 : 1,
            }}
          >
            Neka
          </button>
        </div>
      )}

      {decision === "accepted" && (
        <p style={{ color: "green", marginTop: "15px" }}>
          ✅ Tack! Du har godkänt villkoren. Du skickas vidare strax...
        </p>
      )}
      {decision === "rejected" && (
        <p style={{ color: "red", marginTop: "15px" }}>
          ❌ Du har avvisat villkoren. Du loggas ut.
        </p>
      )}
    </div>
  );
}
