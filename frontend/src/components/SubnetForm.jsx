export default function SubnetForm({ cidr, setCidr, rows, setRows, onSubmit }) {
  const update = (id, key, value) => setRows(rows.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <label>Bloc de départ <input className="mono" value={cidr} onChange={(e) => setCidr(e.target.value)} required /></label>
      {rows.map((r) => (
        <fieldset key={r.id}>
          <label>Nom <input value={r.name} onChange={(e) => update(r.id, "name", e.target.value)} required /></label>
          <label>Hôtes <input type="number" min="1" value={r.hosts} onChange={(e) => update(r.id, "hosts", +e.target.value)} required /></label>
          <label>Croissance % <input type="number" min="0" max="500" value={r.growth} onChange={(e) => update(r.id, "growth", +e.target.value)} /></label>
          <button type="button" disabled={rows.length === 1} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>Supprimer</button>
        </fieldset>
      ))}
      <button type="button" onClick={() => setRows([...rows, { id: crypto.randomUUID(), name: "", hosts: 10, growth: 0 }])}>Ajouter un sous-réseau</button>{" "}
      <button className="primary">Calculer le plan</button>
    </form>
  );
}
