const COLS = [["name", "Nom"], ["network", "Réseau"], ["netmask", "Masque"], ["prefix", "CIDR"],
  ["first_ip", "Première IP"], ["last_ip", "Dernière IP"], ["broadcast", "Broadcast"],
  ["capacity", "Capacité"], ["usable", "Utilisables"], ["waste", "Marge"], ["utilization", "Usage %"]];

function Table({ rows, cols }) {
  return (
    <div className="scroll">
      <table>
        <thead><tr>{cols.map(([k, label]) => <th key={k}>{label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.cidr}>{cols.map(([k]) => <td key={k}>{k === "prefix" ? `/${r[k]}` : r[k]}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Results({ plan }) {
  return (
    <section>
      <h2>Sous-réseaux</h2>
      <Table rows={plan.subnets} cols={COLS} />
      <h2>Blocs libres ({plan.free_addresses} adresses)</h2>
      {plan.free_blocks.length
        ? <Table rows={plan.free_blocks} cols={[["cidr", "Bloc"], ["netmask", "Masque"], ["network", "Début"], ["broadcast", "Fin"], ["capacity", "Adresses"]]} />
        : <p>La plage est entièrement allouée.</p>}
    </section>
  );
}
