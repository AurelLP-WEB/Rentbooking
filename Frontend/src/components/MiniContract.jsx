import CompanyContract from "./contracts/CompanyContract";
import ClientContract from "./contracts/ClientContract";

export default function MiniContract({ userRole }) {
  return (
    <div>
      {userRole === "company" && <CompanyContract />}
      {userRole === "client" && <ClientContract />}
    </div>
  );
}

