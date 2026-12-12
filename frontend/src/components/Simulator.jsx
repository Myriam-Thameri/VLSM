import { useState } from "react";
import { post } from "../api";

export default function Simulator({ plan }) {
  const [hosts, setHosts] = useState(10);
  const [ip, setIp] = useState("");
  const [added, setAdded] = useState("");
  const [found, setFound] = useState("");
  const cidr = plan.base.cidr;

  async function testAdd(e) {
    e.preventDefault();
    try {
      // Les blocs existants sont réservés : aucune renumérotation
      const r = await post("vlsm", { cidr, reserved: plan.subnets.map((s) => s.cidr), subnets: [{ name: "Test", hosts }] });
      const s = r.subnets[0];
      setAdded(`Possible en ${s.cidr} (${s.usable} hôtes). Il resterait ${r.free_addresses} adresses.`);
    } catch (err) { setAdded(err.message); }
  }

  async function locate(e) {
    e.preventDefault();
    try {
      const r = await post("lookup", { ip, cidr, allocations: plan.subnets.map(({ name, cidr }) => ({ name, cidr })) });
      setFound(r.status === "allocated" ? `${r.name} (${r.cidr}), adresse ${r.role}`
        : r.status === "free" ? "Dans un bloc libre" : `Hors de ${cidr}`);
    } catch (err) { setFound(err.message); }
  }

  return (
    <section>
      <h2>Simulateur</h2>
      <form onSubmit={testAdd}>
        <label>Hôtes du nouveau segment <input type="number" min="1" value={hosts} onChange={(e) => setHosts(+e.target.value)} required /></label>
        <button>Tester l'ajout</button> <output>{added}</output>
      </form>
      <form onSubmit={locate}>
        <label>Adresse IP <input className="mono" value={ip} onChange={(e) => setIp(e.target.value)} required /></label>
        <button>Localiser</button> <output>{found}</output>
      </form>
    </section>
  );
}
