import { useState } from "react";
import { post } from "./api";
import SubnetForm from "./components/SubnetForm.jsx";
import RangeMap from "./components/RangeMap.jsx";
import Results from "./components/Results.jsx";
import Simulator from "./components/Simulator.jsx";
import AiPanel from "./components/AiPanel.jsx";

export default function App() {
  const [cidr, setCidr] = useState("192.168.10.0/24");
  const [rows, setRows] = useState([
    { id: crypto.randomUUID(), name: "Bureaux", hosts: 90, growth: 20 },
    { id: crypto.randomUUID(), name: "WiFi invités", hosts: 40, growth: 0 },
    { id: crypto.randomUUID(), name: "Serveurs", hosts: 12, growth: 50 },
  ]);
  const [result, setResult] = useState(null); // { plan, request }
  const [error, setError] = useState("");

  async function calculate() {
    const request = { cidr, subnets: rows.map(({ id, ...s }) => s) };
    try {
      setResult({ request, plan: await post("vlsm", request) });
      setError("");
    } catch (e) {
      setResult(null);
      setError(e.message);
    }
  }

  // Toute modification du formulaire périme le plan affiché
  const edit = (setter) => (value) => { setter(value); setResult(null); };

  return (
    <main>
      <h1>Découpe VLSM</h1>
      <SubnetForm cidr={cidr} setCidr={edit(setCidr)} rows={rows} setRows={edit(setRows)} onSubmit={calculate} />
      {error && <p role="alert" className="error">{error}</p>}
      <AiPanel result={result}
        onSubnets={(list) => edit(setRows)(list.map((s) => ({ ...s, id: crypto.randomUUID() })))} />
      {result && (
        <>
          <RangeMap plan={result.plan} />
          <Results plan={result.plan} />
          <Simulator key={JSON.stringify(result.request)} plan={result.plan} />
        </>
      )}
    </main>
  );
}
