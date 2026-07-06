const { useState, useMemo } = React;

// ─────────────────────────────────────────────────────────────
// Parâmetros de cabos — Southwire / NEC Chapter 9, Table 9
// R (AC, 75°C) e X em ohms por 1000 ft, condutores em eletroduto PVC
// Ampacidade: NEC 310.16, coluna 75°C
// ─────────────────────────────────────────────────────────────
const CABLES = [
  { size: "14 AWG",    rCu: 3.1,   rAl: null,  x: 0.058, ampCu: 20,  ampAl: null },
  { size: "12 AWG",    rCu: 2.0,   rAl: 3.2,   x: 0.054, ampCu: 25,  ampAl: 20 },
  { size: "10 AWG",    rCu: 1.2,   rAl: 2.0,   x: 0.050, ampCu: 35,  ampAl: 30 },
  { size: "8 AWG",     rCu: 0.78,  rAl: 1.3,   x: 0.052, ampCu: 50,  ampAl: 40 },
  { size: "6 AWG",     rCu: 0.49,  rAl: 0.81,  x: 0.051, ampCu: 65,  ampAl: 50 },
  { size: "4 AWG",     rCu: 0.31,  rAl: 0.51,  x: 0.048, ampCu: 85,  ampAl: 65 },
  { size: "3 AWG",     rCu: 0.25,  rAl: 0.40,  x: 0.047, ampCu: 100, ampAl: 75 },
  { size: "2 AWG",     rCu: 0.19,  rAl: 0.32,  x: 0.045, ampCu: 115, ampAl: 90 },
  { size: "1 AWG",     rCu: 0.15,  rAl: 0.25,  x: 0.046, ampCu: 130, ampAl: 100 },
  { size: "1/0 AWG",   rCu: 0.12,  rAl: 0.20,  x: 0.044, ampCu: 150, ampAl: 120 },
  { size: "2/0 AWG",   rCu: 0.10,  rAl: 0.16,  x: 0.043, ampCu: 175, ampAl: 135 },
  { size: "3/0 AWG",   rCu: 0.077, rAl: 0.13,  x: 0.042, ampCu: 200, ampAl: 155 },
  { size: "4/0 AWG",   rCu: 0.062, rAl: 0.10,  x: 0.041, ampCu: 230, ampAl: 180 },
  { size: "250 kcmil", rCu: 0.052, rAl: 0.085, x: 0.041, ampCu: 255, ampAl: 205 },
  { size: "300 kcmil", rCu: 0.044, rAl: 0.071, x: 0.041, ampCu: 285, ampAl: 230 },
  { size: "350 kcmil", rCu: 0.038, rAl: 0.061, x: 0.040, ampCu: 310, ampAl: 250 },
  { size: "400 kcmil", rCu: 0.033, rAl: 0.054, x: 0.040, ampCu: 335, ampAl: 270 },
  { size: "500 kcmil", rCu: 0.027, rAl: 0.043, x: 0.039, ampCu: 380, ampAl: 310 },
  { size: "600 kcmil", rCu: 0.023, rAl: 0.036, x: 0.039, ampCu: 420, ampAl: 340 },
  { size: "750 kcmil", rCu: 0.019, rAl: 0.029, x: 0.038, ampCu: 475, ampAl: 385 },
  { size: "1000 kcmil",rCu: 0.015, rAl: 0.023, x: 0.037, ampCu: 545, ampAl: 445 },
];

const LIMIT = 5.0; // % máximo de queda de tensão
const FT_PER_M = 3.28084;

function calcVD(cable, { material, phases, current, lengthFt, pf, n, voltage }) {
  const r = material === "cu" ? cable.rCu : cable.rAl;
  const amp = material === "cu" ? cable.ampCu : cable.ampAl;
  if (r == null) return null;
  const sinPhi = Math.sqrt(Math.max(0, 1 - pf * pf));
  const zEff = r * pf + cable.x * sinPhi; // Ω/1000 ft efetivo
  const k = phases === 3 ? Math.sqrt(3) : 2;
  const vd = (k * current * zEff * (lengthFt / 1000)) / n;
  const pct = (vd / voltage) * 100;
  return { vd, pct, zEff, amp, ampOk: amp != null && current / n <= amp };
}

function App() {
  const [tag, setTag] = useState("");
  const [sizeIdx, setSizeIdx] = useState(8); // 1 AWG
  const [material, setMaterial] = useState("cu");
  const [phases, setPhases] = useState(3);
  const [voltage, setVoltage] = useState(380);
  const [current, setCurrent] = useState(100);
  const [length, setLength] = useState(120);
  const [unit, setUnit] = useState("m");
  const [pf, setPf] = useState(0.85);
  const [n, setN] = useState(1);

  const result = useMemo(() => {
    const lengthFt = unit === "m" ? length * FT_PER_M : Number(length);
    const params = { material, phases, current: Number(current), lengthFt, pf: Number(pf), n: Number(n), voltage: Number(voltage) };
    if (!(params.current > 0) || !(lengthFt > 0) || !(params.voltage > 0) || !(params.pf > 0 && params.pf <= 1) || !(params.n >= 1)) {
      return { error: "Preencha corrente, distância, tensão, FP (0–1) e nº de cabos com valores válidos." };
    }

    const chosenCable = CABLES[sizeIdx];
    const chosen = calcVD(chosenCable, params);
    if (!chosen) return { error: "Este size não está disponível em alumínio nas tabelas Southwire (Table 9)." };

    // Curva completa (para o gráfico)
    const curve = CABLES.map((c, i) => ({ i, size: c.size, res: calcVD(c, params) }));

    // Sugestão: menor cabo (a partir do escolhido) com QT < 5% e ampacidade OK,
    // mantendo o nº de cabos; se nenhum atender, aumenta cabos por fase.
    let suggestion = null;
    outer: for (let extra = 0; extra <= 3; extra++) {
      const nTry = params.n + extra;
      const startIdx = extra === 0 ? sizeIdx : 0;
      for (let i = startIdx; i < CABLES.length; i++) {
        const r = calcVD(CABLES[i], { ...params, n: nTry });
        if (r && r.pct < LIMIT && r.ampOk) {
          suggestion = { cable: CABLES[i], idx: i, n: nTry, res: r };
          break outer;
        }
      }
    }

    return { params, chosenCable, chosen, curve, suggestion };
  }, [tag, sizeIdx, material, phases, voltage, current, length, unit, pf, n]);

  const ok = result.chosen && result.chosen.pct < LIMIT;
  const fmt = (v, d = 2) => (v == null ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));

  return (
    <div className="app">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Saira+Semi+Condensed:wght@500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
        :root {
          --bg: #eceff2; --panel: #ffffff; --ink: #1d2530; --muted: #5c6875;
          --steel: #c6cdd4; --accent: #0e5da8; --ok: #1e7d46; --bad: #b3261e;
          --plate: #2a323c; --plate-edge: #3d4854;
        }
        * { box-sizing: border-box; }
        .app { min-height: 100vh; background: var(--bg); color: var(--ink);
          font-family: 'Saira Semi Condensed', system-ui, sans-serif; padding: 24px 16px 48px; }
        .wrap { max-width: 980px; margin: 0 auto; }
        header { border-bottom: 3px solid var(--ink); padding-bottom: 12px; margin-bottom: 20px;
          display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 8px; }
        h1 { margin: 0; font-size: 26px; font-weight: 700; letter-spacing: .5px; text-transform: uppercase; }
        .sub { font-family: 'IBM Plex Mono', monospace; font-size: 12px; color: var(--muted); }
        .grid { display: grid; grid-template-columns: 380px 1fr; gap: 20px; }
        @media (max-width: 820px) { .grid { grid-template-columns: 1fr; } }
        .card { background: var(--panel); border: 1px solid var(--steel); border-radius: 6px; padding: 18px; }
        .card h2 { margin: 0 0 14px; font-size: 13px; text-transform: uppercase; letter-spacing: 1.2px; color: var(--muted); }
        label { display: block; font-size: 12px; font-weight: 600; text-transform: uppercase;
          letter-spacing: .6px; color: var(--muted); margin-bottom: 4px; }
        input, select { width: 100%; padding: 8px 10px; border: 1px solid var(--steel); border-radius: 4px;
          font-family: 'IBM Plex Mono', monospace; font-size: 14px; color: var(--ink); background: #fbfcfd; }
        input:focus, select:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
        .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
        .row3 { display: grid; grid-template-columns: 2fr 1fr; gap: 12px; margin-bottom: 12px; }
        .seg { display: flex; border: 1px solid var(--steel); border-radius: 4px; overflow: hidden; }
        .seg button { flex: 1; padding: 8px 4px; border: 0; background: #fbfcfd; cursor: pointer;
          font-family: 'IBM Plex Mono', monospace; font-size: 13px; color: var(--muted); }
        .seg button.on { background: var(--accent); color: #fff; font-weight: 600; }
        /* ── Placa de identificação (nameplate) ─────────────── */
        .plate { background: linear-gradient(160deg, var(--plate-edge), var(--plate) 40%);
          border-radius: 8px; padding: 20px 22px; color: #e8edf2; position: relative;
          box-shadow: inset 0 1px 0 rgba(255,255,255,.15), 0 4px 14px rgba(0,0,0,.25);
          border: 1px solid #171c22; margin-bottom: 16px; }
        .screw { position: absolute; width: 10px; height: 10px; border-radius: 50%;
          background: radial-gradient(circle at 35% 30%, #cfd6dd, #6b747d 70%); }
        .screw::after { content: ""; position: absolute; left: 1px; right: 1px; top: 4px; height: 1.5px; background: #3a4149; }
        .plate .tagline { font-family: 'IBM Plex Mono', monospace; font-size: 11px; letter-spacing: 2px;
          color: #9fb0c0; text-transform: uppercase; }
        .plate .tagname { font-size: 24px; font-weight: 700; letter-spacing: 1px; margin: 2px 0 12px; }
        .plate table { width: 100%; border-collapse: collapse; font-family: 'IBM Plex Mono', monospace; font-size: 13px; }
        .plate td { padding: 5px 0; border-top: 1px solid rgba(255,255,255,.12); }
        .plate td:last-child { text-align: right; font-weight: 600; }
        .vdbig { font-family: 'IBM Plex Mono', monospace; font-size: 40px; font-weight: 600; line-height: 1; }
        .status { display: inline-block; padding: 3px 10px; border-radius: 3px; font-size: 12px;
          font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
        .st-ok { background: var(--ok); color: #fff; } .st-bad { background: var(--bad); color: #fff; }
        .gauge { height: 10px; background: rgba(255,255,255,.15); border-radius: 5px; margin: 12px 0 4px; position: relative; }
        .gauge .fill { height: 100%; border-radius: 5px; }
        .gauge .lim { position: absolute; top: -4px; bottom: -4px; width: 2px; background: #ffd23f; }
        .sug { border: 1px dashed var(--accent); background: #eef4fb; border-radius: 6px; padding: 14px 16px; margin-top: 14px; }
        .sug .stitle { font-size: 12px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: var(--accent); }
        .sug .sname { font-family: 'IBM Plex Mono', monospace; font-size: 20px; font-weight: 600; margin: 4px 0; }
        .warn { margin-top: 10px; padding: 8px 12px; border-left: 4px solid #d99a00; background: #fdf6e3;
          font-size: 13px; border-radius: 0 4px 4px 0; }
        .chart-note { font-size: 11px; color: var(--muted); font-family: 'IBM Plex Mono', monospace; margin-top: 6px; }
        .foot { margin-top: 20px; font-size: 11.5px; color: var(--muted); font-family: 'IBM Plex Mono', monospace; line-height: 1.6; }
      `}</style>

      <div className="wrap">
        <header>
          <div>
            <h1>Queda de Tensão · Cabos BT</h1>
            <div className="sub">Southwire / NEC Ch.9 Table 9 · R e X (75°C, PVC) · limite {LIMIT.toFixed(1)}%</div>
          </div>
        </header>

        <div className="grid">
          {/* ── Entradas ─────────────────────────────────── */}
          <div className="card">
            <h2>Dados do circuito</h2>

            <div className="row3">
              <div>
                <label>Tag do circuito</label>
                <input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="ex.: QDF-01 / CCM-3" />
              </div>
              <div>
                <label>Material</label>
                <div className="seg">
                  <button className={material === "cu" ? "on" : ""} onClick={() => setMaterial("cu")}>Cu</button>
                  <button className={material === "al" ? "on" : ""} onClick={() => setMaterial("al")}>Al</button>
                </div>
              </div>
            </div>

            <div className="row">
              <div>
                <label>Size do cabo</label>
                <select value={sizeIdx} onChange={(e) => setSizeIdx(Number(e.target.value))}>
                  {CABLES.map((c, i) => (
                    <option key={c.size} value={i} disabled={material === "al" && c.rAl == null}>{c.size}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Cabos por fase</label>
                <input type="number" min="1" max="8" value={n} onChange={(e) => setN(e.target.value)} />
              </div>
            </div>

            <div className="row">
              <div>
                <label>Sistema</label>
                <div className="seg">
                  <button className={phases === 3 ? "on" : ""} onClick={() => setPhases(3)}>Trifásico</button>
                  <button className={phases === 1 ? "on" : ""} onClick={() => setPhases(1)}>Monofásico</button>
                </div>
              </div>
              <div>
                <label>Tensão (V)</label>
                <input type="number" min="1" value={voltage} onChange={(e) => setVoltage(e.target.value)} />
              </div>
            </div>

            <div className="row">
              <div>
                <label>Corrente (A)</label>
                <input type="number" min="0" value={current} onChange={(e) => setCurrent(e.target.value)} />
              </div>
              <div>
                <label>Fator de potência</label>
                <input type="number" min="0.05" max="1" step="0.01" value={pf} onChange={(e) => setPf(e.target.value)} />
              </div>
            </div>

            <div className="row" style={{ marginBottom: 0 }}>
              <div>
                <label>Distância</label>
                <input type="number" min="0" value={length} onChange={(e) => setLength(e.target.value)} />
              </div>
              <div>
                <label>Unidade</label>
                <div className="seg">
                  <button className={unit === "m" ? "on" : ""} onClick={() => setUnit("m")}>metros</button>
                  <button className={unit === "ft" ? "on" : ""} onClick={() => setUnit("ft")}>pés</button>
                </div>
              </div>
            </div>
          </div>

          {/* ── Resultados ───────────────────────────────── */}
          <div>
            {result.error ? (
              <div className="card">{result.error}</div>
            ) : (
              <>
                {/* Placa de identificação */}
                <div className="plate">
                  <span className="screw" style={{ top: 8, left: 8 }} />
                  <span className="screw" style={{ top: 8, right: 8 }} />
                  <span className="screw" style={{ bottom: 8, left: 8 }} />
                  <span className="screw" style={{ bottom: 8, right: 8 }} />
                  <div className="tagline">Circuito</div>
                  <div className="tagname">{tag.trim() || "SEM TAG"}</div>

                  <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
                    <div>
                      <div className="tagline">Queda de tensão</div>
                      <div className="vdbig" style={{ color: ok ? "#7fd6a3" : "#ff8f87" }}>
                        {fmt(result.chosen.pct)}<span style={{ fontSize: 20 }}>%</span>
                      </div>
                    </div>
                    <div style={{ paddingBottom: 6 }}>
                      <span className={"status " + (ok ? "st-ok" : "st-bad")}>
                        {ok ? "Atende · < 5%" : "Reprovado · ≥ 5%"}
                      </span>
                    </div>
                  </div>

                  <div className="gauge">
                    <div className="fill" style={{
                      width: Math.min(100, (result.chosen.pct / 8) * 100) + "%",
                      background: ok ? "#4caf7d" : "#e05d55" }} />
                    <div className="lim" style={{ left: (LIMIT / 8) * 100 + "%" }} title="Limite 5%" />
                  </div>
                  <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, color: "#9fb0c0" }}>
                    escala 0–8% · marca amarela = limite {LIMIT.toFixed(0)}%
                  </div>

                  <table style={{ marginTop: 12 }}>
                    <tbody>
                      <tr><td>Cabo selecionado</td><td>{result.params.n > 1 ? result.params.n + "× " : ""}{result.chosenCable.size} ({material === "cu" ? "cobre" : "alumínio"})</td></tr>
                      <tr><td>Queda absoluta</td><td>{fmt(result.chosen.vd)} V</td></tr>
                      <tr><td>Z efetiva (R·cosφ + X·senφ)</td><td>{fmt(result.chosen.zEff, 4)} Ω/1000 ft</td></tr>
                      <tr><td>Corrente por condutor</td><td>{fmt(result.params.current / result.params.n, 1)} A / {result.chosen.amp ?? "—"} A (75°C)</td></tr>
                    </tbody>
                  </table>
                </div>

                {!result.chosen.ampOk && (
                  <div className="warn">
                    ⚠ A corrente por condutor excede a ampacidade de 75°C (NEC 310.16) do cabo selecionado.
                  </div>
                )}

                {/* Sugestão */}
                <div className="card">
                  <h2>Sugestão automática</h2>
                  {result.suggestion ? (
                    result.suggestion.idx === sizeIdx && result.suggestion.n === result.params.n && ok && result.chosen.ampOk ? (
                      <div>O cabo selecionado já atende ao critério de queda &lt; {LIMIT.toFixed(0)}% e à ampacidade — nenhuma alteração necessária.</div>
                    ) : (
                      <div className="sug">
                        <div className="stitle">Cabo sugerido</div>
                        <div className="sname">
                          {result.suggestion.n > 1 ? result.suggestion.n + "× " : ""}{result.suggestion.cable.size} ({material === "cu" ? "Cu" : "Al"})
                        </div>
                        <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13 }}>
                          Queda: <b style={{ color: "var(--ok)" }}>{fmt(result.suggestion.res.pct)}%</b>
                          {" · "}{fmt(result.suggestion.res.vd)} V
                          {" · "}{fmt(result.params.current / result.suggestion.n, 1)} A/cond. ≤ {result.suggestion.res.amp} A
                        </div>
                        {result.suggestion.n > result.params.n && (
                          <div style={{ fontSize: 12.5, marginTop: 6, color: "var(--muted)" }}>
                            Nenhum size único atendeu — foi necessário aumentar para {result.suggestion.n} cabos por fase.
                          </div>
                        )}
                      </div>
                    )
                  ) : (
                    <div>Nenhuma combinação (até {result.params.n + 3} cabos por fase, até 1000 kcmil) atende ao limite de {LIMIT.toFixed(0)}%. Revise a distância, a tensão ou considere média tensão.</div>
                  )}
                </div>

                {/* Curva por size */}
                <div className="card" style={{ marginTop: 16 }}>
                  <h2>Queda de tensão por size ({result.params.n}× por fase)</h2>
                  <svg viewBox="0 0 720 200" width="100%" role="img" aria-label="Queda de tensão por size de cabo">
                    {(() => {
                      const data = result.curve.filter((d) => d.res);
                      const maxPct = Math.max(LIMIT * 1.4, ...data.map((d) => Math.min(d.res.pct, 20)));
                      const bw = 720 / data.length;
                      const yLim = 170 - (LIMIT / maxPct) * 150;
                      return (
                        <>
                          {data.map((d, k) => {
                            const h = Math.min((d.res.pct / maxPct) * 150, 150);
                            const isSel = d.i === sizeIdx;
                            const isSug = result.suggestion && d.i === result.suggestion.idx && result.suggestion.n === result.params.n;
                            const pass = d.res.pct < LIMIT;
                            return (
                              <g key={d.size}>
                                <rect x={k * bw + 3} y={170 - h} width={bw - 6} height={h}
                                  fill={isSel ? "#0e5da8" : isSug ? "#1e7d46" : pass ? "#b9c6d2" : "#e3b3af"}
                                  stroke={isSel || isSug ? "#1d2530" : "none"} strokeWidth="1.5" rx="2" />
                                <text x={k * bw + bw / 2} y={186} textAnchor="middle"
                                  fontSize="8.5" fontFamily="IBM Plex Mono, monospace"
                                  fill={isSel || isSug ? "#1d2530" : "#7d8894"}
                                  fontWeight={isSel || isSug ? 700 : 400}
                                  transform={`rotate(-35 ${k * bw + bw / 2} 186)`}>
                                  {d.size.replace(" AWG", "").replace(" kcmil", "k")}
                                </text>
                              </g>
                            );
                          })}
                          <line x1="0" x2="720" y1={yLim} y2={yLim} stroke="#d99a00" strokeWidth="2" strokeDasharray="6 4" />
                          <text x="714" y={yLim - 5} textAnchor="end" fontSize="10"
                            fontFamily="IBM Plex Mono, monospace" fill="#a87700">limite {LIMIT.toFixed(0)}%</text>
                        </>
                      );
                    })()}
                  </svg>
                  <div className="chart-note">■ azul = selecionado · ■ verde = sugerido · barras claras = atende · avermelhadas = reprova</div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="foot">
          Método Southwire (impedância efetiva): QT = k · I · (R·cosφ + X·senφ) · L / (1000 · n), com k = √3 (3φ, F-F) ou 2 (1φ).
          R e X conforme NEC Chapter 9 Table 9 (condutores a 75°C em eletroduto PVC). Ampacidade de referência: NEC 310.16, 75°C, sem fatores de correção.
          Ferramenta de apoio — o dimensionamento final deve ser verificado por engenheiro responsável.
        </div>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
