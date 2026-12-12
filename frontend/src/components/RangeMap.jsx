const toInt = (ip) => ip.split(".").reduce((n, o) => n * 256 + Number(o), 0);
const COLORS = ["#1d5fd1", "#b4570f", "#0d7a63", "#8a3fb0", "#b02e52", "#56690f"];

export default function RangeMap({ plan }) {
  const blocks = [
    ...plan.subnets.map((s, i) => ({ ...s, color: COLORS[i % COLORS.length] })),
    ...plan.free_blocks.map((f) => ({ ...f, name: "Libre" })),
  ].sort((a, b) => toInt(a.network) - toInt(b.network));
  const used = 100 - (100 * plan.free_addresses) / plan.base.capacity;
  return (
    <section>
      <h2>Occupation de {plan.base.cidr} : {used.toFixed(1)} %</h2>
      <div className="map">
        {blocks.map((b) => (
          <div key={b.cidr} className={b.color ? "" : "free"} title={`${b.name} ${b.cidr}`}
            style={{ flexGrow: b.capacity, background: b.color }} />
        ))}
      </div>
      <ul className="legend">
        {blocks.map((b) => (
          <li key={b.cidr}><i className={b.color ? "" : "free"} style={{ background: b.color }} />{b.name} <span className="mono">{b.cidr}</span></li>
        ))}
      </ul>
    </section>
  );
}
