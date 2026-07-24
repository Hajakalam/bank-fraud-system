import { useState, useEffect, useRef, useCallback } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area } from "recharts";

const FRAUD_RULES = {
  LARGE_AMOUNT: { id: "R001", desc: "Transaction > ₹1,00,000", weight: 30 },
  RAPID_TRANSACTIONS: { id: "R002", desc: "5+ transactions in 1 minute", weight: 35 },
  GEO_ANOMALY: { id: "R003", desc: "Different city within 5 mins", weight: 40 },
  NIGHT_TRANSACTION: { id: "R004", desc: "Transaction at 2–4 AM", weight: 20 },
  SPENDING_SPIKE: { id: "R005", desc: "5× user average spend", weight: 25 },
  FAILED_ATTEMPTS: { id: "R006", desc: "Multiple failed attempts", weight: 30 },
  SUSPICIOUS_RECIPIENT: { id: "R007", desc: "Flagged recipient account", weight: 45 },
};

const CITIES = ["Mumbai", "Delhi", "Bangalore", "Chennai", "Kolkata", "Hyderabad", "Pune", "Ahmedabad"];
const CATEGORIES = ["Food & Dining", "Shopping", "Travel", "Healthcare", "Entertainment", "Utilities", "Transfer", "ATM Withdrawal"];
const MERCHANTS = ["Swiggy", "Amazon", "MakeMyTrip", "Apollo Pharmacy", "BookMyShow", "Tata Power", "NEFT Transfer", "ATM", "Flipkart", "Zomato", "Ola", "Uber", "BigBasket", "Myntra", "Netflix"];
const SUSPICIOUS_ACCOUNTS = ["ACC-9947", "ACC-3821", "ACC-7734"];

const USERS = [
  { id: "U001", name: "Priya Sharma", avgSpend: 12000, city: "Mumbai", balance: 245000 },
  { id: "U002", name: "Rahul Verma", avgSpend: 8500, city: "Delhi", balance: 183000 },
  { id: "U003", name: "Anita Desai", avgSpend: 22000, city: "Bangalore", balance: 412000 },
  { id: "U004", name: "Karan Mehta", avgSpend: 6200, city: "Chennai", balance: 97000 },
  { id: "U005", name: "Sneha Patel", avgSpend: 15000, city: "Hyderabad", balance: 321000 },
];

let txnCounter = 1000;
const recentTxnsByUser = {};

function generateTransaction(userOverride) {
  const user = userOverride || USERS[Math.floor(Math.random() * USERS.length)];
  const isFraudulent = Math.random() < 0.18;
  const now = new Date();
  const hour = now.getHours();

  let amount, city, merchant, category, toAccount, status;

  if (isFraudulent) {
    const fraudType = Math.floor(Math.random() * 4);
    if (fraudType === 0) amount = 100000 + Math.floor(Math.random() * 400000);
    else if (fraudType === 1) amount = user.avgSpend * (5 + Math.random() * 3);
    else amount = Math.floor(Math.random() * 50000) + 5000;

    city = Math.random() < 0.5 ? CITIES[Math.floor(Math.random() * CITIES.length)] : user.city;
    toAccount = Math.random() < 0.4 ? SUSPICIOUS_ACCOUNTS[Math.floor(Math.random() * SUSPICIOUS_ACCOUNTS.length)] : `ACC-${Math.floor(Math.random() * 9000) + 1000}`;
  } else {
    amount = Math.floor(Math.random() * user.avgSpend * 1.5) + 200;
    city = Math.random() < 0.9 ? user.city : CITIES[Math.floor(Math.random() * CITIES.length)];
    toAccount = `ACC-${Math.floor(Math.random() * 9000) + 1000}`;
  }

  category = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
  merchant = MERCHANTS[Math.floor(Math.random() * MERCHANTS.length)];
  status = Math.random() < 0.08 ? "failed" : "completed";

  const txn = {
    id: `TXN${++txnCounter}`,
    userId: user.id,
    userName: user.name,
    amount: Math.round(amount),
    city,
    merchant,
    category,
    toAccount,
    status,
    timestamp: new Date().toISOString(),
    hour,
  };

  const flags = [];
  let riskScore = 0;

  if (txn.amount > 100000) { flags.push(FRAUD_RULES.LARGE_AMOUNT); riskScore += FRAUD_RULES.LARGE_AMOUNT.weight; }
  if (!recentTxnsByUser[user.id]) recentTxnsByUser[user.id] = [];
  recentTxnsByUser[user.id] = recentTxnsByUser[user.id].filter(t => Date.now() - new Date(t).getTime() < 60000);
  if (recentTxnsByUser[user.id].length >= 4) { flags.push(FRAUD_RULES.RAPID_TRANSACTIONS); riskScore += FRAUD_RULES.RAPID_TRANSACTIONS.weight; }
  recentTxnsByUser[user.id].push(txn.timestamp);
  if (city !== user.city && Math.random() < 0.6) { flags.push(FRAUD_RULES.GEO_ANOMALY); riskScore += FRAUD_RULES.GEO_ANOMALY.weight; }
  if (hour >= 2 && hour <= 4) { flags.push(FRAUD_RULES.NIGHT_TRANSACTION); riskScore += FRAUD_RULES.NIGHT_TRANSACTION.weight; }
  if (txn.amount > user.avgSpend * 5) { flags.push(FRAUD_RULES.SPENDING_SPIKE); riskScore += FRAUD_RULES.SPENDING_SPIKE.weight; }
  if (txn.status === "failed") { flags.push(FRAUD_RULES.FAILED_ATTEMPTS); riskScore += FRAUD_RULES.FAILED_ATTEMPTS.weight; }
  if (SUSPICIOUS_ACCOUNTS.includes(toAccount)) { flags.push(FRAUD_RULES.SUSPICIOUS_RECIPIENT); riskScore += FRAUD_RULES.SUSPICIOUS_RECIPIENT.weight; }

  txn.flags = flags;
  txn.riskScore = Math.min(100, riskScore);
  txn.isFraud = flags.length > 0 && riskScore >= 30;

  return txn;
}

const COLORS = { blue: "#2a78d6", orange: "#eb6834", green: "#1baf7a", red: "#e34948", yellow: "#eda100", purple: "#4a3aa7", aqua: "#1baf7a" };

const riskColor = (score) => score >= 70 ? "#e34948" : score >= 40 ? "#eda100" : "#1baf7a";
const riskLabel = (score) => score >= 70 ? "High" : score >= 40 ? "Medium" : "Low";
const fmt = (n) => n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(1)}K` : `₹${n}`;
const fmtFull = (n) => `₹${n.toLocaleString("en-IN")}`;
const fmtTime = (iso) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function App() {
  const [transactions, setTransactions] = useState(() => {
    const seed = [];
    for (let i = 0; i < 40; i++) seed.push(generateTransaction());
    return seed;
  });
  const [activeView, setActiveView] = useState("dashboard");
  const [streaming, setStreaming] = useState(true);
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [filterRisk, setFilterRisk] = useState("all");
  const [aiExplanation, setAiExplanation] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const intervalRef = useRef(null);

  const addTransaction = useCallback(() => {
    const txn = generateTransaction();
    setTransactions(prev => [txn, ...prev].slice(0, 200));
  }, []);

  useEffect(() => {
    if (streaming) {
      intervalRef.current = setInterval(addTransaction, 1800);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [streaming, addTransaction]);

  const fraudTxns = transactions.filter(t => t.isFraud);
  const totalAmount = transactions.reduce((s, t) => s + t.amount, 0);
  const fraudAmount = fraudTxns.reduce((s, t) => s + t.amount, 0);
  const fraudRate = transactions.length ? ((fraudTxns.length / transactions.length) * 100).toFixed(1) : 0;

  const hourlyData = Array.from({ length: 24 }, (_, h) => ({
    hour: `${h}:00`,
    total: transactions.filter(t => new Date(t.timestamp).getHours() === h).length,
    fraud: transactions.filter(t => new Date(t.timestamp).getHours() === h && t.isFraud).length,
  }));

  const categoryData = CATEGORIES.map(cat => ({
    name: cat.split(" ")[0],
    amount: transactions.filter(t => t.category === cat).reduce((s, t) => s + t.amount, 0),
    count: transactions.filter(t => t.category === cat).length,
  })).sort((a, b) => b.amount - a.amount).slice(0, 6);

  const riskDistribution = [
    { name: "Low (0-39)", value: transactions.filter(t => t.riskScore < 40).length, color: "#1baf7a" },
    { name: "Medium (40-69)", value: transactions.filter(t => t.riskScore >= 40 && t.riskScore < 70).length, color: "#eda100" },
    { name: "High (70-100)", value: transactions.filter(t => t.riskScore >= 70).length, color: "#e34948" },
  ];

  const topRiskyUsers = USERS.map(u => ({
    ...u,
    fraudCount: fraudTxns.filter(t => t.userId === u.id).length,
    avgRisk: Math.round(transactions.filter(t => t.userId === u.id).reduce((s, t) => s + t.riskScore, 0) / Math.max(1, transactions.filter(t => t.userId === u.id).length)),
  })).sort((a, b) => b.fraudCount - a.fraudCount);

  const recentStream = transactions.slice(0, 8);

  const filteredFraud = fraudTxns.filter(t => {
    if (filterRisk === "high") return t.riskScore >= 70;
    if (filterRisk === "medium") return t.riskScore >= 40 && t.riskScore < 70;
    return true;
  });

  async function getAiExplanation(txn) {
    setAiLoading(true);
    setAiExplanation("");
    try {
      const prompt = `You are a banking fraud analyst AI. Analyze this transaction and explain in 3-4 sentences why it was flagged as suspicious. Be specific and professional.

Transaction Details:
- ID: ${txn.id}
- User: ${txn.userName} (avg spend: ${fmtFull(USERS.find(u => u.id === txn.userId)?.avgSpend || 0)}/txn)
- Amount: ${fmtFull(txn.amount)}
- Merchant: ${txn.merchant}
- Category: ${txn.category}
- City: ${txn.city} (home city: ${USERS.find(u => u.id === txn.userId)?.city})
- Time: ${new Date(txn.timestamp).toLocaleString("en-IN")}
- Risk Score: ${txn.riskScore}/100
- Flags triggered: ${txn.flags.map(f => f.desc).join(", ")}
- Recipient: ${txn.toAccount}

Provide a concise fraud analyst explanation.`;

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await res.json();
      setAiExplanation(data.content?.[0]?.text || "Unable to generate explanation.");
    } catch {
      setAiExplanation("AI explanation unavailable at this time.");
    }
    setAiLoading(false);
  }

  const s = {
    app: { fontFamily: "var(--font-sans)", color: "var(--text-primary)", minHeight: "100vh", background: "var(--surface-0)", padding: "0" },
    header: { background: "var(--surface-2)", borderBottom: "0.5px solid var(--border)", padding: "0 1.5rem", display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", position: "sticky", top: 0, zIndex: 10 },
    logo: { display: "flex", alignItems: "center", gap: "10px", fontWeight: 500, fontSize: "16px" },
    logoIcon: { width: "32px", height: "32px", background: "#2a78d6", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: "16px" },
    nav: { display: "flex", gap: "4px" },
    navBtn: (active) => ({ padding: "6px 14px", borderRadius: "var(--radius)", border: "none", background: active ? "var(--bg-accent)" : "transparent", color: active ? "var(--text-accent)" : "var(--text-secondary)", cursor: "pointer", fontSize: "13px", fontWeight: active ? 500 : 400 }),
    streamBadge: { display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "var(--text-secondary)" },
    dot: (on) => ({ width: "8px", height: "8px", borderRadius: "50%", background: on ? "#1baf7a" : "#e34948", flexShrink: 0 }),
    streamBtn: { padding: "5px 12px", borderRadius: "var(--radius)", border: "0.5px solid var(--border-strong)", background: "transparent", cursor: "pointer", fontSize: "12px", color: "var(--text-secondary)" },
    main: { padding: "1.5rem", maxWidth: "1200px", margin: "0 auto" },
    grid4: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "1.5rem" },
    grid3: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px", marginBottom: "1.5rem" },
    grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "1.5rem" },
    metricCard: (accent) => ({ background: "var(--surface-1)", borderRadius: "var(--radius)", padding: "1rem", border: accent ? `1px solid ${accent}22` : "0.5px solid var(--border)" }),
    metricLabel: { fontSize: "12px", color: "var(--text-secondary)", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.04em" },
    metricValue: { fontSize: "26px", fontWeight: 500, lineHeight: 1.1 },
    metricSub: { fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" },
    card: { background: "var(--surface-2)", border: "0.5px solid var(--border)", borderRadius: "12px", padding: "1rem 1.25rem" },
    cardTitle: { fontSize: "13px", fontWeight: 500, color: "var(--text-secondary)", marginBottom: "1rem", textTransform: "uppercase", letterSpacing: "0.05em" },
    txnRow: (fraud) => ({ display: "flex", alignItems: "center", padding: "10px 12px", borderRadius: "8px", background: fraud ? "#e3494808" : "transparent", border: `0.5px solid ${fraud ? "#e3494830" : "var(--border)"}`, marginBottom: "6px", cursor: "pointer", gap: "12px" }),
    badge: (color, bg) => ({ fontSize: "11px", padding: "2px 8px", borderRadius: "20px", background: bg, color, fontWeight: 500, whiteSpace: "nowrap" }),
    riskBar: (score) => ({ height: "4px", borderRadius: "2px", background: `linear-gradient(90deg, ${riskColor(score)} ${score}%, var(--border) ${score}%)`, marginTop: "4px" }),
    table: { width: "100%", borderCollapse: "collapse", fontSize: "13px" },
    th: { textAlign: "left", padding: "8px 12px", fontSize: "11px", color: "var(--text-muted)", fontWeight: 500, letterSpacing: "0.05em", borderBottom: "0.5px solid var(--border)" },
    td: { padding: "10px 12px", borderBottom: "0.5px solid var(--border)", color: "var(--text-primary)", verticalAlign: "middle" },
    modal: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" },
    modalInner: { background: "var(--surface-2)", borderRadius: "16px", border: "0.5px solid var(--border)", padding: "1.5rem", maxWidth: "520px", width: "100%", maxHeight: "80vh", overflowY: "auto" },
    flagChip: { display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "11px", padding: "3px 8px", borderRadius: "20px", background: "#e3494812", color: "#a32d2d", border: "0.5px solid #e3494840", marginRight: "6px", marginBottom: "6px" },
    closeBtn: { float: "right", background: "transparent", border: "none", cursor: "pointer", fontSize: "18px", color: "var(--text-muted)", lineHeight: 1 },
    filterRow: { display: "flex", gap: "8px", marginBottom: "1rem" },
    filterBtn: (active) => ({ padding: "5px 14px", borderRadius: "20px", border: `0.5px solid ${active ? "var(--border-accent)" : "var(--border)"}`, background: active ? "var(--bg-accent)" : "transparent", color: active ? "var(--text-accent)" : "var(--text-secondary)", cursor: "pointer", fontSize: "12px", fontWeight: active ? 500 : 400 }),
    sectionTitle: { fontSize: "18px", fontWeight: 500, marginBottom: "1rem", color: "var(--text-primary)" },
    aiBox: { background: "var(--bg-accent)", border: "0.5px solid var(--border-accent)", borderRadius: "8px", padding: "12px", marginTop: "12px", fontSize: "13px", color: "var(--text-primary)", lineHeight: 1.6 },
    genBtn: { marginTop: "12px", padding: "8px 16px", borderRadius: "var(--radius)", border: "0.5px solid var(--border-accent)", background: "transparent", color: "var(--text-accent)", cursor: "pointer", fontSize: "13px", fontWeight: 500 },
    emptyState: { textAlign: "center", padding: "3rem", color: "var(--text-muted)" },
  };

  return (
    <div style={s.app}>
      <h2 className="sr-only">Banking Fraud Detection and Transaction Analytics System</h2>

      {/* Header */}
      <div style={s.header}>
        <div style={s.logo}>
          <div style={s.logoIcon}><i className="ti ti-shield-check" aria-hidden="true" /></div>
          FraudGuard
        </div>
        <div style={s.nav}>
          {[["dashboard", "Dashboard"], ["live", "Live Feed"], ["alerts", "Fraud Alerts"], ["analytics", "Analytics"], ["accounts", "Accounts"]].map(([v, label]) => (
            <button key={v} style={s.navBtn(activeView === v)} onClick={() => setActiveView(v)}>{label}</button>
          ))}
        </div>
        <div style={s.streamBadge}>
          <div style={s.dot(streaming)} />
          <span>{streaming ? "Live" : "Paused"}</span>
          <button style={s.streamBtn} onClick={() => setStreaming(p => !p)}>
            {streaming ? "Pause" : "Resume"}
          </button>
        </div>
      </div>

      <div style={s.main}>
        {/* DASHBOARD */}
        {activeView === "dashboard" && (
          <>
            <div style={{ marginBottom: "1.5rem" }}>
              <div style={{ fontSize: "22px", fontWeight: 500, marginBottom: "4px" }}>Transaction Overview</div>
              <div style={{ fontSize: "14px", color: "var(--text-secondary)" }}>{transactions.length} transactions analysed · Real-time fraud detection active</div>
            </div>

            <div style={s.grid4}>
              {[
                { label: "Total Transactions", value: transactions.length, sub: `${recentStream.length} in last batch`, accent: null },
                { label: "Fraudulent Alerts", value: fraudTxns.length, sub: `${fraudRate}% fraud rate`, accent: "#e34948" },
                { label: "Total Volume", value: fmt(totalAmount), sub: `${fmt(fraudAmount)} at risk`, accent: null },
                { label: "Avg Risk Score", value: Math.round(transactions.reduce((s, t) => s + t.riskScore, 0) / Math.max(1, transactions.length)), sub: "Out of 100", accent: null },
              ].map(m => (
                <div key={m.label} style={s.metricCard(m.accent)}>
                  <div style={s.metricLabel}>{m.label}</div>
                  <div style={{ ...s.metricValue, color: m.accent || "var(--text-primary)" }}>{m.value}</div>
                  <div style={s.metricSub}>{m.sub}</div>
                </div>
              ))}
            </div>

            <div style={s.grid2}>
              <div style={s.card}>
                <div style={s.cardTitle}>Transactions by hour</div>
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={hourlyData.slice(6, 22)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e1e0d9" />
                    <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#898781" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#898781" }} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6, border: "0.5px solid #ccc" }} />
                    <Area type="monotone" dataKey="total" stroke="#2a78d6" fill="#2a78d620" strokeWidth={2} name="Total" />
                    <Area type="monotone" dataKey="fraud" stroke="#e34948" fill="#e3494820" strokeWidth={2} name="Fraud" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div style={s.card}>
                <div style={s.cardTitle}>Risk score distribution</div>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                  <PieChart width={140} height={140}>
                    <Pie data={riskDistribution} cx={65} cy={65} innerRadius={40} outerRadius={65} dataKey="value" strokeWidth={2}>
                      {riskDistribution.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                  </PieChart>
                  <div>
                    {riskDistribution.map(r => (
                      <div key={r.name} style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                        <div style={{ width: "10px", height: "10px", borderRadius: "2px", background: r.color, flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: "13px", fontWeight: 500 }}>{r.value}</div>
                          <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{r.name}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div style={s.grid2}>
              <div style={s.card}>
                <div style={s.cardTitle}>Spending by category</div>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={categoryData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e1e0d9" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#898781" }} tickFormatter={v => fmt(v)} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#898781" }} width={70} />
                    <Tooltip formatter={v => fmtFull(v)} contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                    <Bar dataKey="amount" fill="#2a78d6" radius={[0, 4, 4, 0]} name="Amount" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div style={s.card}>
                <div style={s.cardTitle}>Top risky accounts</div>
                {topRiskyUsers.map((u, i) => (
                  <div key={u.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "8px 0", borderBottom: i < 4 ? "0.5px solid var(--border)" : "none" }}>
                    <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: u.fraudCount > 2 ? "#e3494815" : "var(--bg-accent)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: 500, color: u.fraudCount > 2 ? "#a32d2d" : "var(--text-accent)", flexShrink: 0 }}>
                      {u.name.split(" ").map(n => n[0]).join("")}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: "13px", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{u.name}</div>
                      <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{u.city} · {u.fraudCount} flags</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "14px", fontWeight: 500, color: riskColor(u.avgRisk) }}>{u.avgRisk}</div>
                      <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>avg risk</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* LIVE FEED */}
        {activeView === "live" && (
          <>
            <div style={{ ...s.sectionTitle, display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={s.dot(streaming)} />
              Live transaction stream
            </div>
            <div style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "1rem" }}>
              Showing latest {Math.min(50, transactions.length)} transactions · {streaming ? "Auto-refreshing" : "Stream paused"}
            </div>
            {transactions.slice(0, 50).map(t => (
              <div key={t.id} style={s.txnRow(t.isFraud)} onClick={() => { setSelectedTxn(t); setAiExplanation(""); }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: t.isFraud ? "#e3494815" : "var(--surface-1)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <i className={`ti ${t.isFraud ? "ti-alert-triangle" : "ti-arrow-up-right"}`} style={{ fontSize: "16px", color: t.isFraud ? "#e34948" : "#2a78d6" }} aria-hidden="true" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "13px", fontWeight: 500 }}>{t.merchant} · {t.userName}</div>
                  <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{t.city} · {t.category} · {fmtTime(t.timestamp)}</div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontSize: "14px", fontWeight: 500 }}>{fmtFull(t.amount)}</div>
                  <div style={s.riskBar(t.riskScore)} />
                  <div style={{ fontSize: "10px", color: riskColor(t.riskScore), marginTop: "2px" }}>{riskLabel(t.riskScore)} risk · {t.riskScore}</div>
                </div>
                {t.isFraud && <span style={s.badge("#a32d2d", "#e3494815")}>FRAUD</span>}
              </div>
            ))}
          </>
        )}

        {/* FRAUD ALERTS */}
        {activeView === "alerts" && (
          <>
            <div style={s.sectionTitle}>Fraud alerts ({fraudTxns.length})</div>
            <div style={s.filterRow}>
              {[["all", "All"], ["high", "High Risk"], ["medium", "Medium Risk"]].map(([v, l]) => (
                <button key={v} style={s.filterBtn(filterRisk === v)} onClick={() => setFilterRisk(v)}>{l}</button>
              ))}
            </div>
            {filteredFraud.length === 0 && <div style={s.emptyState}><i className="ti ti-shield-check" style={{ fontSize: "32px", display: "block", marginBottom: "8px" }} /><br />No alerts in this filter</div>}
            <div style={{ overflowX: "auto" }}>
              <table style={s.table}>
                <thead>
                  <tr>
                    {["TXN ID", "User", "Amount", "Merchant", "City", "Risk Score", "Flags", "Time", ""].map(h => (
                      <th key={h} style={s.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredFraud.map(t => (
                    <tr key={t.id} style={{ cursor: "pointer" }} onClick={() => { setSelectedTxn(t); setAiExplanation(""); }}>
                      <td style={s.td}><code style={{ fontSize: "11px" }}>{t.id}</code></td>
                      <td style={s.td}>{t.userName}</td>
                      <td style={{ ...s.td, fontWeight: 500 }}>{fmtFull(t.amount)}</td>
                      <td style={s.td}>{t.merchant}</td>
                      <td style={s.td}>{t.city}</td>
                      <td style={s.td}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <div style={{ width: "32px", height: "4px", borderRadius: "2px", background: "#e1e0d9", overflow: "hidden" }}>
                            <div style={{ width: `${t.riskScore}%`, height: "100%", background: riskColor(t.riskScore) }} />
                          </div>
                          <span style={{ color: riskColor(t.riskScore), fontWeight: 500 }}>{t.riskScore}</span>
                        </div>
                      </td>
                      <td style={s.td}>{t.flags.length} flag{t.flags.length !== 1 ? "s" : ""}</td>
                      <td style={{ ...s.td, color: "var(--text-muted)", fontSize: "12px" }}>{fmtTime(t.timestamp)}</td>
                      <td style={s.td}><button style={{ background: "transparent", border: "0.5px solid var(--border)", padding: "3px 8px", borderRadius: "var(--radius)", cursor: "pointer", fontSize: "11px", color: "var(--text-secondary)" }}>Review</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ANALYTICS */}
        {activeView === "analytics" && (
          <>
            <div style={s.sectionTitle}>Transaction analytics</div>
            <div style={s.grid4}>
              {[
                { label: "Completed", value: transactions.filter(t => t.status === "completed").length, color: "#1baf7a" },
                { label: "Failed", value: transactions.filter(t => t.status === "failed").length, color: "#e34948" },
                { label: "Fraud by Value", value: fmt(fraudAmount), color: "#e34948" },
                { label: "Clean by Value", value: fmt(totalAmount - fraudAmount), color: "#1baf7a" },
              ].map(m => (
                <div key={m.label} style={s.metricCard(m.color)}>
                  <div style={s.metricLabel}>{m.label}</div>
                  <div style={{ ...s.metricValue, color: m.color }}>{m.value}</div>
                </div>
              ))}
            </div>

            <div style={s.card}>
              <div style={s.cardTitle}>Hourly transaction volume (total vs fraud)</div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={hourlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e1e0d9" />
                  <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#898781" }} interval={2} />
                  <YAxis tick={{ fontSize: 11, fill: "#898781" }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                  <Bar dataKey="total" fill="#2a78d6" radius={[4, 4, 0, 0]} name="Total" />
                  <Bar dataKey="fraud" fill="#e34948" radius={[4, 4, 0, 0]} name="Fraud" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div style={{ ...s.card, marginTop: "1rem" }}>
              <div style={s.cardTitle}>Fraud rule trigger frequency</div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={Object.values(FRAUD_RULES).map(r => ({ name: r.id, desc: r.desc.split(" ").slice(0, 3).join(" "), count: transactions.filter(t => t.flags.some(f => f.id === r.id)).length }))} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e1e0d9" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#898781" }} />
                  <YAxis type="category" dataKey="desc" tick={{ fontSize: 11, fill: "#898781" }} width={110} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                  <Bar dataKey="count" fill="#eb6834" radius={[0, 4, 4, 0]} name="Triggered" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {/* ACCOUNTS */}
        {activeView === "accounts" && (
          <>
            <div style={s.sectionTitle}>Account overview</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "16px" }}>
              {topRiskyUsers.map(u => {
                const userTxns = transactions.filter(t => t.userId === u.id);
                const userFraud = userTxns.filter(t => t.isFraud);
                const userTotal = userTxns.reduce((s, t) => s + t.amount, 0);
                return (
                  <div key={u.id} style={{ ...s.card, border: userFraud.length > 2 ? "1px solid #e3494840" : "0.5px solid var(--border)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                      <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: userFraud.length > 2 ? "#e3494815" : "var(--bg-accent)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: 500, color: userFraud.length > 2 ? "#a32d2d" : "var(--text-accent)", flexShrink: 0 }}>
                        {u.name.split(" ").map(n => n[0]).join("")}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 500, fontSize: "14px" }}>{u.name}</div>
                        <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>{u.id} · {u.city}</div>
                      </div>
                      {userFraud.length > 2 && <span style={s.badge("#a32d2d", "#e3494815")}>HIGH RISK</span>}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "12px" }}>
                      {[
                        ["Balance", fmtFull(u.balance)],
                        ["Avg Spend", fmtFull(u.avgSpend)],
                        ["Transactions", userTxns.length],
                        ["Fraud Flags", userFraud.length],
                      ].map(([label, val]) => (
                        <div key={label} style={{ background: "var(--surface-1)", borderRadius: "6px", padding: "8px" }}>
                          <div style={{ fontSize: "10px", color: "var(--text-muted)", marginBottom: "2px" }}>{label}</div>
                          <div style={{ fontSize: "13px", fontWeight: 500 }}>{val}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>Risk profile</div>
                    <div style={{ height: "4px", borderRadius: "2px", background: "var(--border)", overflow: "hidden" }}>
                      <div style={{ width: `${u.avgRisk}%`, height: "100%", background: riskColor(u.avgRisk) }} />
                    </div>
                    <div style={{ fontSize: "11px", color: riskColor(u.avgRisk), marginTop: "4px" }}>Score: {u.avgRisk}/100 — {riskLabel(u.avgRisk)} risk</div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Modal */}
      {selectedTxn && (
        <div style={s.modal} onClick={e => { if (e.target === e.currentTarget) setSelectedTxn(null); }}>
          <div style={s.modalInner}>
            <button style={s.closeBtn} onClick={() => setSelectedTxn(null)} aria-label="Close">×</button>
            <div style={{ fontWeight: 500, fontSize: "16px", marginBottom: "4px" }}>Transaction detail</div>
            <div style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "1rem" }}>{selectedTxn.id}</div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "1rem" }}>
              {[
                ["Amount", fmtFull(selectedTxn.amount)],
                ["User", selectedTxn.userName],
                ["Merchant", selectedTxn.merchant],
                ["Category", selectedTxn.category],
                ["City", selectedTxn.city],
                ["Recipient", selectedTxn.toAccount],
                ["Status", selectedTxn.status],
                ["Time", fmtTime(selectedTxn.timestamp)],
              ].map(([k, v]) => (
                <div key={k} style={{ background: "var(--surface-1)", borderRadius: "6px", padding: "8px" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-muted)", marginBottom: "2px" }}>{k}</div>
                  <div style={{ fontSize: "13px", fontWeight: 500 }}>{v}</div>
                </div>
              ))}
            </div>

            <div style={{ marginBottom: "12px" }}>
              <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>Risk score: <b style={{ color: riskColor(selectedTxn.riskScore) }}>{selectedTxn.riskScore}/100</b></div>
              <div style={{ height: "6px", borderRadius: "3px", background: "var(--border)", overflow: "hidden" }}>
                <div style={{ width: `${selectedTxn.riskScore}%`, height: "100%", background: riskColor(selectedTxn.riskScore) }} />
              </div>
            </div>

            {selectedTxn.flags.length > 0 && (
              <div style={{ marginBottom: "12px" }}>
                <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>Flags triggered ({selectedTxn.flags.length})</div>
                <div>
                  {selectedTxn.flags.map(f => (
                    <span key={f.id} style={s.flagChip}><i className="ti ti-alert-circle" style={{ fontSize: "12px" }} aria-hidden="true" /> {f.desc}</span>
                  ))}
                </div>
              </div>
            )}

            <button style={s.genBtn} onClick={() => getAiExplanation(selectedTxn)} disabled={aiLoading}>
              {aiLoading ? "Generating AI analysis…" : "Generate AI explanation ↗"}
            </button>

            {aiExplanation && (
              <div style={s.aiBox}>
                <div style={{ fontSize: "11px", color: "var(--text-accent)", fontWeight: 500, marginBottom: "6px" }}>AI FRAUD ANALYST</div>
                {aiExplanation}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
