import { useState } from "react";

export default function CompanyContract() {
  const [decision, setDecision] = useState(null);

  return (
    <div style={{ marginTop: "40px", textAlign: "center" }}>
      <h2 style={{ fontSize: "20px", fontWeight: "bold", marginBottom: "10px" }}>
        🧾 Villkor för anslutna företag till BokaRent
      </h2>

      <p style={{ maxWidth: "700px", margin: "10px auto", lineHeight: "1.6", textAlign: "left" }}>
        Genom att registrera ditt företag på BokaRent godkänner du följande:
        <br /><br />
        BokaRent är en digital plattform som förmedlar kontakt mellan kunder och tjänsteföretag.
        <br />
        BokaRent är inte part i avtalet mellan företaget och kunden.
        <br />
        Företaget ansvarar själv för sina tjänster, bokningar, kundkontakt, reklamationer och återbetalningar.
        <br />
        BokaRent tar ut en provision på 5 % per bokning som sker via plattformen.
        <br />
        Provisionen dras automatiskt vid betalning via Stripe eller liknande betaltjänst.
        <br />
        BokaRent ansvarar inte för kundens agerande, kvaliteten på företagets arbete eller tekniska problem.
        <br />
        Företaget ska ange korrekta uppgifter, följa svensk lag och utföra tjänster på ett professionellt sätt.
        <br />
        Personuppgifter hanteras enligt GDPR och används endast för bokning, betalning och kommunikation.
        <br />
        BokaRent har rätt att avsluta samarbetet vid missbruk, olämpligt beteende eller brott mot villkoren.
        <br /><br />
        Genom att trycka på <strong>“Godkänn”</strong> bekräftar du att du har läst och accepterar dessa villkor
        samt de fullständiga användarvillkoren på{" "}
        <a
          href="/pdf/villkor_firma.pdf"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "#007BFF", textDecoration: "underline" }}
        >
          Villkor för företag (PDF)
        </a>.
      </p>

      {decision === null && (
        <div style={{ marginTop: "20px" }}>
          <button
            onClick={() => setDecision("accepted")}
            style={{
              backgroundColor: "#22c55e",
              color: "white",
              border: "none",
              padding: "10px 20px",
              borderRadius: "8px",
              cursor: "pointer",
              marginRight: "10px",
            }}
          >
            Godkänn
          </button>
          <button
            onClick={() => setDecision("rejected")}
            style={{
              backgroundColor: "#ef4444",
              color: "white",
              border: "none",
              padding: "10px 20px",
              borderRadius: "8px",
              cursor: "pointer",
            }}
          >
            Neka
          </button>
        </div>
      )}

      {decision === "accepted" && (
        <p style={{ color: "green", marginTop: "15px" }}>
          ✅ Tack! Du har godkänt villkoren för företag på BokaRent.
        </p>
      )}
      {decision === "rejected" && (
        <p style={{ color: "red", marginTop: "15px" }}>
          ❌ Du har avvisat villkoren. Kontakta BokaRent för mer information.
        </p>
      )}
    </div>
  );
}

