import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Play, Pause, Square, Plus, Trash2, ChevronDown, ChevronRight,
  Clock, BookOpen, BarChart3, Info, Sparkles, Award, Target,
  CheckCircle2, Circle, Shuffle, Flame, TrendingUp, X, GraduationCap,
  CalendarDays, ListChecks, Layers, Coffee
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, CartesianGrid
} from "recharts";

const STORAGE_KEY = "study-ledger-state-v3";
const PALETTE = ["#6366F1", "#F59E0B", "#10B981", "#EC4899", "#06B6D4", "#84CC16", "#F43F5E", "#8B5CF6"];

const RANKS = [
  { min: 0, name: "Rookie", color: "#94A3B8" },
  { min: 10, name: "Bronze", color: "#B45309" },
  { min: 20, name: "Bronze II", color: "#C2751A" },
  { min: 30, name: "Silver", color: "#8B98A8" },
  { min: 40, name: "Silver II", color: "#A0AEC0" },
  { min: 50, name: "Gold", color: "#D4A017" },
  { min: 60, name: "Gold II", color: "#E8B923" },
  { min: 70, name: "Platinum", color: "#2DD4BF" },
  { min: 80, name: "Diamond", color: "#60A5FA" },
  { min: 90, name: "Master", color: "#8B5CF6" },
  { min: 100, name: "Legend", color: "#F43F5E" },
];

function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
function todayStr() { return new Date().toISOString().slice(0, 10); }
function fmtClock(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
  return [h, m, s].map(v => String(v).padStart(2, "0")).join(":");
}
function fmtMinutes(totalSec) {
  const mins = Math.round(totalSec / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${h}h ${m}m`;
}
function getRank(pct) {
  let r = RANKS[0];
  for (const rank of RANKS) if (pct >= rank.min) r = rank;
  return r;
}
function nextRank(pct) {
  return RANKS.find(r => r.min > pct) || null;
}
function defaultSubjects() {
  return ["Physics", "Chemistry", "Biology", "Bangla"].map((name, i) => ({
    id: uid(), name, color: PALETTE[i % PALETTE.length], chapters: []
  }));
}

export default function StudyLedger() {
  const [loaded, setLoaded] = useState(false);
  const [subjects, setSubjects] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [settings, setSettings] = useState({ dailyGoalMinutes: 120 });
  const [activeTab, setActiveTab] = useState("timer");
  const firstLoad = useRef(true);

  // ---------- Load ----------
  useEffect(() => {
    (async () => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const data = JSON.parse(raw);
          setSubjects(data.subjects && data.subjects.length ? data.subjects : defaultSubjects());
          setSessions(data.sessions || []);
          setCheckpoints(data.checkpoints || []);
          setSettings(data.settings || { dailyGoalMinutes: 120 });
        } else {
          setSubjects(defaultSubjects());
        }
      } catch (e) {
        setSubjects(defaultSubjects());
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // ---------- Save ----------
  useEffect(() => {
    if (!loaded) return;
    if (firstLoad.current) { firstLoad.current = false; return; }
    const payload = JSON.stringify({ subjects, sessions, checkpoints, settings });
    try {
      window.localStorage.setItem(STORAGE_KEY, payload);
    } catch (e) {
      // storage full or unavailable — ignore
    }
  }, [subjects, sessions, checkpoints, settings, loaded]);

  // ---------- Derived ----------
  const allTopics = useMemo(() => {
    let total = 0, done = 0;
    subjects.forEach(s => s.chapters.forEach(c => c.topics.forEach(t => { total++; if (t.done) done++; })));
    return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
  }, [subjects]);

  const subjectProgress = useMemo(() => {
    return subjects.map(s => {
      let total = 0, done = 0;
      s.chapters.forEach(c => c.topics.forEach(t => { total++; if (t.done) done++; }));
      const pct = total ? Math.round((done / total) * 100) : 0;
      return { ...s, total, done, pct };
    });
  }, [subjects]);

  const totals = useMemo(() => {
    const now = new Date();
    const today = todayStr();
    const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 6);
    const monthAgo = new Date(now); monthAgo.setDate(now.getDate() - 29);
    let todaySec = 0, weekSec = 0, monthSec = 0;
    sessions.forEach(s => {
      const d = new Date(s.date);
      if (s.date === today) todaySec += s.durationSec;
      if (d >= new Date(weekAgo.toDateString())) weekSec += s.durationSec;
      if (d >= new Date(monthAgo.toDateString())) monthSec += s.durationSec;
    });
    return { todaySec, weekSec, monthSec };
  }, [sessions]);

  const streak = useMemo(() => {
    const days = new Set(sessions.map(s => s.date));
    let count = 0;
    let d = new Date();
    while (true) {
      const key = d.toISOString().slice(0, 10);
      if (days.has(key)) { count++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return count;
  }, [sessions]);

  const last14 = useMemo(() => {
    const arr = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const sec = sessions.filter(s => s.date === key).reduce((a, s) => a + s.durationSec, 0);
      arr.push({ label: d.toLocaleDateString(undefined, { day: "2-digit", month: "short" }), minutes: Math.round(sec / 60) });
    }
    return arr;
  }, [sessions]);

  const subjectBreakdown = useMemo(() => {
    return subjects.map(s => {
      const sec = sessions.filter(ss => ss.subjectId === s.id).reduce((a, ss) => a + ss.durationSec, 0);
      return { name: s.name, minutes: Math.round(sec / 60), color: s.color };
    }).filter(x => x.minutes > 0);
  }, [subjects, sessions]);

  const avgFocus = useMemo(() => {
    const rated = sessions.filter(s => s.focusRating);
    if (!rated.length) return null;
    return (rated.reduce((a, s) => a + s.focusRating, 0) / rated.length).toFixed(1);
  }, [sessions]);

  const gpaChance = useMemo(() => {
    const progressScore = allTopics.pct * 0.6;
    const streakScore = Math.min(streak, 20) * 1.2;
    const focusScore = avgFocus ? (avgFocus / 5) * 15 : 5;
    const consistencyBonus = totals.weekSec > 60 * 60 * 5 ? 5 : 0;
    return Math.max(2, Math.min(99, Math.round(progressScore + streakScore + focusScore + consistencyBonus)));
  }, [allTopics, streak, avgFocus, totals]);

  const rank = getRank(allTopics.pct);
  const nRank = nextRank(allTopics.pct);

  return (
    <div style={{ fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif", background: "#F5F6FB", minHeight: "100vh", color: "#1D2333" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@500;600;700;800&family=Inter:wght@400;500;600;700&display=swap');
        .font-display { font-family: 'Sora', ui-sans-serif, system-ui, sans-serif; }
        * { box-sizing: border-box; }
        .card { background: #fff; border: 1px solid #E7E9F3; border-radius: 16px; }
        .card:hover.hoverable { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(79,70,229,0.08); }
        .accordion-body { overflow: hidden; transition: max-height 0.35s ease, opacity 0.3s ease; }
        .btn-press:active { transform: scale(0.97); }
        .tab-btn { transition: all 0.25s ease; }
        @keyframes spin-ring { from { stroke-dashoffset: 0; } }
        @keyframes flicker { 0%,100% { opacity: 1; transform: scale(1) rotate(-1deg);} 50% { opacity: 0.75; transform: scale(0.95) rotate(1deg);} }
        .flame { animation: flicker 1.6s ease-in-out infinite; display: inline-block; }
        @keyframes popIn { from { opacity:0; transform: scale(0.7);} to {opacity:1; transform: scale(1);} }
        .pop { animation: popIn 0.25s cubic-bezier(.34,1.56,.64,1); }
        @keyframes fadeUp { from {opacity:0; transform: translateY(8px);} to {opacity:1; transform:translateY(0);} }
        .fade-up { animation: fadeUp 0.4s ease both; }
        @keyframes breathe { 0%,100%{transform:scale(1);} 50%{transform:scale(1.02);} }
        .breathe { animation: breathe 3s ease-in-out infinite; }
        @keyframes slotSpin { from { transform: translateY(0);} to { transform: translateY(-100%);} }
        input, select, textarea { font-family: inherit; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-thumb { background: #D8DCEE; border-radius: 8px; }
      `}</style>

      <div style={{ display: "flex", minHeight: "100vh" }}>
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} rank={rank} pct={allTopics.pct} />
        <main style={{ flex: 1, padding: "28px 32px", maxWidth: 1180, margin: "0 auto", width: "100%" }}>
          <Header totals={totals} streak={streak} goal={settings.dailyGoalMinutes} />
          {!loaded ? (
            <div style={{ padding: 60, textAlign: "center", color: "#8890A6" }}>Loading your data…</div>
          ) : (
            <>
              {activeTab === "timer" && (
                <TimerTab
                  subjects={subjectProgress}
                  sessions={sessions}
                  setSessions={setSessions}
                  checkpoints={checkpoints}
                  setCheckpoints={setCheckpoints}
                />
              )}
              {activeTab === "syllabus" && (
                <SyllabusTab
                  subjects={subjectProgress}
                  setSubjects={setSubjects}
                  rank={rank}
                  overallPct={allTopics.pct}
                />
              )}
              {activeTab === "analytics" && (
                <AnalyticsTab
                  sessions={sessions}
                  subjects={subjects}
                  last14={last14}
                  subjectBreakdown={subjectBreakdown}
                  totals={totals}
                  streak={streak}
                  allTopics={allTopics}
                  rank={rank}
                  nRank={nRank}
                  gpaChance={gpaChance}
                  settings={settings}
                  setSettings={setSettings}
                />
              )}
              {activeTab === "about" && <AboutTab />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

// ============================== SIDEBAR ==============================
function Sidebar({ activeTab, setActiveTab, rank, pct }) {
  const items = [
    { id: "timer", label: "Timer", icon: Clock },
    { id: "syllabus", label: "Syllabus", icon: BookOpen },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "about", label: "About", icon: Info },
  ];
  return (
    <aside style={{ width: 220, background: "#151A2E", color: "#fff", padding: "24px 16px", display: "flex", flexDirection: "column", gap: 8, position: "sticky", top: 0, height: "100vh" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 8px 24px" }}>
        <div style={{ width: 34, height: 34, borderRadius: 10, background: "linear-gradient(135deg,#6366F1,#8B5CF6)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <GraduationCap size={19} color="#fff" />
        </div>
        <span className="font-display" style={{ fontWeight: 700, fontSize: 17, letterSpacing: 0.2 }}>Study Ledger</span>
      </div>
      {items.map(it => {
        const Icon = it.icon;
        const active = activeTab === it.id;
        return (
          <button
            key={it.id}
            onClick={() => setActiveTab(it.id)}
            className="tab-btn btn-press"
            style={{
              display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 10,
              background: active ? "rgba(99,102,241,0.18)" : "transparent",
              color: active ? "#A5B4FC" : "#C4C8DE", border: "none", cursor: "pointer", fontSize: 14.5, fontWeight: 500, textAlign: "left"
            }}
          >
            <Icon size={17} /> {it.label}
          </button>
        );
      })}
      <div style={{ marginTop: "auto", padding: "14px 10px", borderRadius: 12, background: "rgba(255,255,255,0.05)" }}>
        <div style={{ fontSize: 11, color: "#8890A6", marginBottom: 6 }}>Current rank</div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: rank.color, fontWeight: 700, fontSize: 13.5 }}>
          <Award size={15} /> {rank.name}
        </div>
        <div style={{ height: 6, background: "rgba(255,255,255,0.08)", borderRadius: 4, marginTop: 8, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${pct}%`, background: rank.color, borderRadius: 4, transition: "width 0.6s ease" }} />
        </div>
        <div style={{ fontSize: 11, color: "#8890A6", marginTop: 6 }}>{pct}% syllabus complete</div>
      </div>
    </aside>
  );
}

function Header({ totals, streak, goal }) {
  const goalPct = Math.min(100, Math.round((totals.todaySec / 60 / goal) * 100));
  return (
    <div className="fade-up" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 24, flexWrap: "wrap", gap: 16 }}>
      <div>
        <div style={{ fontSize: 12.5, color: "#8890A6", fontWeight: 600, letterSpacing: 0.4, textTransform: "uppercase" }}>Dashboard</div>
        <h1 className="font-display" style={{ fontSize: 26, margin: "2px 0 0", fontWeight: 700 }}>
          {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
        </h1>
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <StatPill label="Today" value={fmtMinutes(totals.todaySec)} accent="#6366F1" />
        <StatPill label="This week" value={fmtMinutes(totals.weekSec)} accent="#06B6D4" />
        <StatPill label="Streak" value={`${streak} day${streak === 1 ? "" : "s"}`} accent="#F59E0B" icon={<span className="flame">🔥</span>} />
        <StatPill label="Daily goal" value={`${goalPct}%`} accent="#10B981" />
      </div>
    </div>
  );
}
function StatPill({ label, value, accent, icon }) {
  return (
    <div className="card fade-up" style={{ padding: "10px 16px", minWidth: 96 }}>
      <div style={{ fontSize: 10.5, color: "#8890A6", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</div>
      <div style={{ fontSize: 17, fontWeight: 700, color: accent, display: "flex", alignItems: "center", gap: 5 }}>{icon}{value}</div>
    </div>
  );
}

// ============================== TIMER TAB ==============================
function TimerTab({ subjects, sessions, setSessions, checkpoints, setCheckpoints }) {
  const [subjectId, setSubjectId] = useState("");
  const [chapterId, setChapterId] = useState("");
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [pomodoro, setPomodoro] = useState(false);
  const [onBreak, setOnBreak] = useState(false);
  const [pendingSession, setPendingSession] = useState(null);
  const [newCheckpoint, setNewCheckpoint] = useState("");
  const [drawResult, setDrawResult] = useState(null);
  const [drawing, setDrawing] = useState(false);
  const intervalRef = useRef(null);

  const subject = subjects.find(s => s.id === subjectId);
  const chapters = subject ? subject.chapters : [];
  const POMO_FOCUS = 25 * 60, POMO_BREAK = 5 * 60;

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setElapsed(e => {
          const next = e + 1;
          if (pomodoro && !onBreak && next >= POMO_FOCUS) {
            setOnBreak(true);
            return 0;
          }
          if (pomodoro && onBreak && next >= POMO_BREAK) {
            setOnBreak(false);
            return 0;
          }
          return next;
        });
      }, 1000);
    }
    return () => clearInterval(intervalRef.current);
  }, [running, pomodoro, onBreak]);

  const start = () => { if (!subjectId) return; setRunning(true); };
  const pause = () => setRunning(false);
  const stop = () => {
    setRunning(false);
    if (!onBreak && elapsed >= 5) {
      setPendingSession({ subjectId, chapterId, durationSec: elapsed });
    }
    setElapsed(0);
    setOnBreak(false);
  };

  const confirmSession = (focusRating) => {
    const s = pendingSession;
    const subj = subjects.find(x => x.id === s.subjectId);
    const chap = subj?.chapters.find(c => c.id === s.chapterId);
    setSessions(prev => [...prev, {
      id: uid(), subjectId: s.subjectId, chapterId: s.chapterId || null,
      subjectName: subj?.name || "Unknown", chapterName: chap?.name || null,
      durationSec: s.durationSec, date: todayStr(), timestamp: Date.now(),
      focusRating, pomodoro
    }]);
    setPendingSession(null);
  };

  const focusTip = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 10) return "Mornings are great for memorization — try formulas or vocabulary now.";
    if (hour < 16) return "Midday focus is solid for problem-solving — tackle tough math or physics sets.";
    if (hour < 20) return "Evenings suit revision — review what you covered earlier today.";
    return "Late study session — keep it light, and protect your sleep for retention.";
  }, []);

  const benefitNote = useMemo(() => {
    const todaySec = sessions.filter(s => s.date === todayStr()).reduce((a, s) => a + s.durationSec, 0);
    const sessCount = sessions.filter(s => s.date === todayStr()).length;
    if (sessCount === 0) return "No sessions logged yet today — start your first one below.";
    const avgLen = todaySec / sessCount / 60;
    if (avgLen < 15) return "Your sessions are short — research shows 25–45 min focus blocks retain more.";
    if (avgLen > 90) return "Long unbroken sessions can tire focus — consider a Pomodoro break pattern.";
    return "Your session length is in a solid focus range — keep this rhythm going.";
  }, [sessions]);

  const addCheckpoint = () => {
    if (!newCheckpoint.trim()) return;
    setCheckpoints(prev => [...prev, { id: uid(), date: todayStr(), text: newCheckpoint.trim(), done: false }]);
    setNewCheckpoint("");
  };
  const toggleCheckpoint = (id) => setCheckpoints(prev => prev.map(c => c.id === id ? { ...c, done: !c.done } : c));
  const removeCheckpoint = (id) => setCheckpoints(prev => prev.filter(c => c.id !== id));
  const todaysCheckpoints = checkpoints.filter(c => c.date === todayStr());

  const runDraw = () => {
    if (!subjects.length) return;
    setDrawing(true);
    setDrawResult(null);
    let ticks = 0;
    const maxTicks = 14;
    const spin = setInterval(() => {
      const s = subjects[Math.floor(Math.random() * subjects.length)];
      setDrawResult({ subjectName: s.name, color: s.color });
      ticks++;
      if (ticks >= maxTicks) {
        clearInterval(spin);
        // weighted toward least-progressed subject
        const weighted = [...subjects].sort((a, b) => a.pct - b.pct);
        const pick = weighted[0] || subjects[0];
        const chap = pick.chapters.find(c => c.topics.some(t => !t.done));
        setDrawResult({ subjectName: pick.name, color: pick.color, chapterName: chap?.name });
        setDrawing(false);
      }
    }, 90);
  };

  const progress = pomodoro
    ? (onBreak ? elapsed / POMO_BREAK : elapsed / POMO_FOCUS)
    : Math.min(1, (elapsed % 3600) / 3600);
  const R = 80, C = 2 * Math.PI * R;

  return (
    <div className="fade-up" style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 20 }}>
      <div className="card" style={{ padding: 28, textAlign: "center" }}>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginBottom: 20, flexWrap: "wrap" }}>
          <select value={subjectId} onChange={e => { setSubjectId(e.target.value); setChapterId(""); }} disabled={running}
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #E2E4F0", fontSize: 13.5, minWidth: 160 }}>
            <option value="">Choose subject…</option>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={chapterId} onChange={e => setChapterId(e.target.value)} disabled={running || !subject}
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #E2E4F0", fontSize: 13.5, minWidth: 160 }}>
            <option value="">Chapter (optional)…</option>
            {chapters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "#5B6178", padding: "8px 10px", border: "1px solid #E2E4F0", borderRadius: 8, cursor: "pointer" }}>
            <input type="checkbox" checked={pomodoro} disabled={running} onChange={e => setPomodoro(e.target.checked)} /> Pomodoro (25/5)
          </label>
        </div>

        <div className={running ? "breathe" : ""} style={{ position: "relative", width: 200, height: 200, margin: "0 auto" }}>
          <svg width="200" height="200" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="100" cy="100" r={R} stroke="#EEF0F8" strokeWidth="12" fill="none" />
            <circle cx="100" cy="100" r={R} stroke={onBreak ? "#10B981" : "#6366F1"} strokeWidth="12" fill="none"
              strokeDasharray={C} strokeDashoffset={C - progress * C} strokeLinecap="round"
              style={{ transition: "stroke-dashoffset 1s linear" }} />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            {onBreak && <div style={{ fontSize: 11, color: "#10B981", fontWeight: 700, marginBottom: 2 }}><Coffee size={12} style={{ display: "inline", marginRight: 3 }} />BREAK</div>}
            <div className="font-display" style={{ fontSize: 32, fontWeight: 700 }}>{fmtClock(elapsed)}</div>
            <div style={{ fontSize: 11.5, color: "#8890A6" }}>{subject ? subject.name : "No subject"}</div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 22 }}>
          {!running ? (
            <button onClick={start} disabled={!subjectId} className="btn-press" style={{ display: "flex", alignItems: "center", gap: 6, padding: "10px 22px", borderRadius: 10, border: "none", background: subjectId ? "#6366F1" : "#C7CAE0", color: "#fff", fontWeight: 600, cursor: subjectId ? "pointer" : "not-allowed" }}>
              <Play size={16} /> Start
            </button>
          ) : (
            <button onClick={pause} className="btn-press" style={{ display: "flex", alignItems: "center", gap: 6, padding: "10px 22px", borderRadius: 10, border: "none", background: "#F59E0B", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
              <Pause size={16} /> Pause
            </button>
          )}
          <button onClick={stop} disabled={elapsed === 0 && !running} className="btn-press" style={{ display: "flex", alignItems: "center", gap: 6, padding: "10px 22px", borderRadius: 10, border: "1px solid #E2E4F0", background: "#fff", color: "#EF4444", fontWeight: 600, cursor: "pointer" }}>
            <Square size={15} /> Stop
          </button>
        </div>

        {pendingSession && (
          <div className="pop card" style={{ marginTop: 22, padding: 18, background: "#F8F9FF", textAlign: "left" }}>
            <div style={{ fontWeight: 700, marginBottom: 8, fontSize: 14 }}>How focused were you? <span style={{ color: "#8890A6", fontWeight: 400 }}>({Math.round(pendingSession.durationSec / 60)} min logged)</span></div>
            <div style={{ display: "flex", gap: 8 }}>
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} onClick={() => confirmSession(n)} className="btn-press" style={{ flex: 1, padding: "8px 0", borderRadius: 8, border: "1px solid #E2E4F0", background: "#fff", cursor: "pointer", fontWeight: 600 }}>{n}</button>
              ))}
            </div>
          </div>
        )}

        <div className="card fade-up" style={{ marginTop: 20, padding: 16, textAlign: "left", background: "#F8F9FF" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 13, marginBottom: 6, color: "#4F46E5" }}>
            <Sparkles size={14} /> Student benefit analysis
          </div>
          <div style={{ fontSize: 13, color: "#4B5069", lineHeight: 1.5 }}>{benefitNote}</div>
          <div style={{ fontSize: 12.5, color: "#8890A6", marginTop: 6 }}>Tip: {focusTip}</div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 14.5, marginBottom: 10 }}>
            <Shuffle size={16} color="#6366F1" /> What should I study first?
          </div>
          {drawResult && (
            <div className="pop" style={{ padding: 12, borderRadius: 10, background: "#F8F9FF", marginBottom: 10, border: `1px solid ${drawResult.color}33` }}>
              <div style={{ fontWeight: 700, color: drawResult.color }}>{drawResult.subjectName}</div>
              {drawResult.chapterName && <div style={{ fontSize: 12.5, color: "#8890A6" }}>Try: {drawResult.chapterName}</div>}
            </div>
          )}
          <button onClick={runDraw} disabled={drawing} className="btn-press" style={{ width: "100%", padding: "9px 0", borderRadius: 9, border: "none", background: "#6366F1", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
            {drawing ? "Drawing…" : "Draw a subject"}
          </button>
          <div style={{ fontSize: 11.5, color: "#A0A6BC", marginTop: 6 }}>Weighted toward subjects you've studied least.</div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 14.5, marginBottom: 10 }}>
            <ListChecks size={16} color="#10B981" /> Today's checkpoints
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <input value={newCheckpoint} onChange={e => setNewCheckpoint(e.target.value)} onKeyDown={e => e.key === "Enter" && addCheckpoint()}
              placeholder="e.g. Finish Physics ch.3 problems" style={{ flex: 1, padding: "8px 10px", borderRadius: 8, border: "1px solid #E2E4F0", fontSize: 13 }} />
            <button onClick={addCheckpoint} className="btn-press" style={{ padding: "0 12px", borderRadius: 8, border: "none", background: "#10B981", color: "#fff", cursor: "pointer" }}><Plus size={16} /></button>
          </div>
          {todaysCheckpoints.length === 0 && <div style={{ fontSize: 12.5, color: "#A0A6BC" }}>No checkpoints yet — add your goals for today.</div>}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {todaysCheckpoints.map(c => (
              <div key={c.id} className="pop" style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 9px", borderRadius: 8, background: c.done ? "#F0FDF7" : "#F8F9FB" }}>
                <button onClick={() => toggleCheckpoint(c.id)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex" }}>
                  {c.done ? <CheckCircle2 size={17} color="#10B981" /> : <Circle size={17} color="#C7CAE0" />}
                </button>
                <span style={{ flex: 1, fontSize: 13, textDecoration: c.done ? "line-through" : "none", color: c.done ? "#A0A6BC" : "#1D2333" }}>{c.text}</span>
                <button onClick={() => removeCheckpoint(c.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#C7CAE0" }}><X size={14} /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================== SYLLABUS TAB ==============================
function SyllabusTab({ subjects, setSubjects, rank, overallPct }) {
  const [expanded, setExpanded] = useState({});
  const [newSubject, setNewSubject] = useState("");
  const [newChapter, setNewChapter] = useState({});
  const [newTopic, setNewTopic] = useState({});

  const addSubject = () => {
    if (!newSubject.trim()) return;
    setSubjects(prev => [...prev, { id: uid(), name: newSubject.trim(), color: PALETTE[prev.length % PALETTE.length], chapters: [] }]);
    setNewSubject("");
  };
  const removeSubject = (id) => setSubjects(prev => prev.filter(s => s.id !== id));
  const addChapter = (subjectId) => {
    const name = (newChapter[subjectId] || "").trim();
    if (!name) return;
    setSubjects(prev => prev.map(s => s.id === subjectId ? { ...s, chapters: [...s.chapters, { id: uid(), name, topics: [] }] } : s));
    setNewChapter(prev => ({ ...prev, [subjectId]: "" }));
  };
  const removeChapter = (subjectId, chapterId) =>
    setSubjects(prev => prev.map(s => s.id === subjectId ? { ...s, chapters: s.chapters.filter(c => c.id !== chapterId) } : s));
  const addTopic = (subjectId, chapterId) => {
    const key = subjectId + chapterId;
    const name = (newTopic[key] || "").trim();
    if (!name) return;
    setSubjects(prev => prev.map(s => s.id === subjectId ? {
      ...s, chapters: s.chapters.map(c => c.id === chapterId ? { ...c, topics: [...c.topics, { id: uid(), name, done: false }] } : c)
    } : s));
    setNewTopic(prev => ({ ...prev, [key]: "" }));
  };
  const toggleTopic = (subjectId, chapterId, topicId) =>
    setSubjects(prev => prev.map(s => s.id === subjectId ? {
      ...s, chapters: s.chapters.map(c => c.id === chapterId ? {
        ...c, topics: c.topics.map(t => t.id === topicId ? { ...t, done: !t.done } : t)
      } : c)
    } : s));
  const removeTopic = (subjectId, chapterId, topicId) =>
    setSubjects(prev => prev.map(s => s.id === subjectId ? {
      ...s, chapters: s.chapters.map(c => c.id === chapterId ? { ...c, topics: c.topics.filter(t => t.id !== topicId) } : c) } : s));

  const toggle = (key) => setExpanded(prev => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="fade-up">
      <div className="card" style={{ padding: 18, marginBottom: 18, display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 12.5, color: "#8890A6", fontWeight: 600 }}>Full syllabus progress</div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 6 }}>
            <div style={{ flex: 1, height: 10, background: "#EEF0F8", borderRadius: 6, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${overallPct}%`, background: `linear-gradient(90deg, #6366F1, ${rank.color})`, borderRadius: 6, transition: "width 0.7s cubic-bezier(.34,1.56,.64,1)" }} />
            </div>
            <span className="font-display" style={{ fontWeight: 700 }}>{overallPct}%</span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 10, background: `${rank.color}18`, color: rank.color, fontWeight: 700, fontSize: 13.5 }}>
          <Award size={16} /> {rank.name} rank
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={newSubject} onChange={e => setNewSubject(e.target.value)} onKeyDown={e => e.key === "Enter" && addSubject()}
            placeholder="Add subject…" style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #E2E4F0", fontSize: 13 }} />
          <button onClick={addSubject} className="btn-press" style={{ padding: "0 14px", borderRadius: 8, border: "none", background: "#6366F1", color: "#fff", cursor: "pointer" }}><Plus size={16} /></button>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {subjects.map(s => {
          const sRank = getRank(s.pct);
          const key = "s" + s.id;
          const open = expanded[key];
          return (
            <div key={s.id} className="card hoverable fade-up" style={{ padding: 16, transition: "transform 0.2s ease, box-shadow 0.2s ease" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={() => toggle(key)}>
                {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: s.color, flexShrink: 0 }} />
                <div style={{ fontWeight: 700, fontSize: 15 }}>{s.name}</div>
                <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: sRank.color, background: `${sRank.color}18`, padding: "3px 8px", borderRadius: 6 }}>{sRank.name}</span>
                  <span style={{ fontSize: 13, color: "#8890A6" }}>{s.done}/{s.total} topics</span>
                  <div style={{ width: 70, height: 7, background: "#EEF0F8", borderRadius: 4, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${s.pct}%`, background: s.color, borderRadius: 4, transition: "width 0.6s ease" }} />
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); removeSubject(s.id); }} style={{ background: "none", border: "none", cursor: "pointer", color: "#C7CAE0" }}><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="accordion-body" style={{ maxHeight: open ? 2000 : 0, opacity: open ? 1 : 0 }}>
                <div style={{ paddingTop: 14, paddingLeft: 26, display: "flex", flexDirection: "column", gap: 10 }}>
                  {s.chapters.map(c => {
                    const ckey = "c" + c.id;
                    const cOpen = expanded[ckey];
                    const cTotal = c.topics.length, cDone = c.topics.filter(t => t.done).length;
                    const cPct = cTotal ? Math.round((cDone / cTotal) * 100) : 0;
                    const tKey = s.id + c.id;
                    return (
                      <div key={c.id} style={{ borderLeft: `2px solid ${s.color}33`, paddingLeft: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }} onClick={() => toggle(ckey)}>
                          {cOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                          <span style={{ fontWeight: 600, fontSize: 13.5 }}>{c.name}</span>
                          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ fontSize: 12, color: "#8890A6" }}>{cDone}/{cTotal} · {cPct}%</span>
                            <button onClick={(e) => { e.stopPropagation(); removeChapter(s.id, c.id); }} style={{ background: "none", border: "none", cursor: "pointer", color: "#C7CAE0" }}><Trash2 size={13} /></button>
                          </div>
                        </div>
                        <div className="accordion-body" style={{ maxHeight: cOpen ? 1000 : 0, opacity: cOpen ? 1 : 0 }}>
                          <div style={{ paddingTop: 8, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 5 }}>
                            {c.topics.map(t => (
                              <div key={t.id} className="pop" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <button onClick={() => toggleTopic(s.id, c.id, t.id)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex" }}>
                                  {t.done ? <CheckCircle2 size={15} color={s.color} /> : <Circle size={15} color="#C7CAE0" />}
                                </button>
                                <span style={{ fontSize: 13, flex: 1, textDecoration: t.done ? "line-through" : "none", color: t.done ? "#A0A6BC" : "#1D2333" }}>{t.name}</span>
                                <button onClick={() => removeTopic(s.id, c.id, t.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#D8DCEE" }}><X size={12} /></button>
                              </div>
                            ))}
                            <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                              <input value={newTopic[tKey] || ""} onChange={e => setNewTopic(prev => ({ ...prev, [tKey]: e.target.value }))}
                                onKeyDown={e => e.key === "Enter" && addTopic(s.id, c.id)} placeholder="Add topic…"
                                style={{ flex: 1, padding: "5px 8px", borderRadius: 6, border: "1px solid #E2E4F0", fontSize: 12.5 }} />
                              <button onClick={() => addTopic(s.id, c.id)} className="btn-press" style={{ padding: "0 10px", borderRadius: 6, border: "none", background: "#EEF0F8", color: "#6366F1", cursor: "pointer" }}><Plus size={13} /></button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div style={{ display: "flex", gap: 6 }}>
                    <input value={newChapter[s.id] || ""} onChange={e => setNewChapter(prev => ({ ...prev, [s.id]: e.target.value }))}
                      onKeyDown={e => e.key === "Enter" && addChapter(s.id)} placeholder="Add chapter…"
                      style={{ flex: 1, padding: "6px 9px", borderRadius: 7, border: "1px solid #E2E4F0", fontSize: 13 }} />
                    <button onClick={() => addChapter(s.id)} className="btn-press" style={{ padding: "0 12px", borderRadius: 7, border: "none", background: "#F1F2FA", color: "#4F46E5", cursor: "pointer", fontSize: 13 }}>+ Chapter</button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================== ANALYTICS TAB ==============================
function AnalyticsTab({ sessions, subjects, last14, subjectBreakdown, totals, streak, allTopics, rank, nRank, gpaChance, settings, setSettings }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState(null);

  const base = new Date();
  base.setDate(1);
  base.setMonth(base.getMonth() + monthOffset);
  const year = base.getFullYear(), month = base.getMonth();
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const dayMinutes = useMemo(() => {
    const map = {};
    sessions.forEach(s => { map[s.date] = (map[s.date] || 0) + s.durationSec; });
    return map;
  }, [sessions]);
  const maxMin = Math.max(1, ...Object.values(dayMinutes).map(s => s / 60));

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const selDaySessions = selectedDay ? sessions.filter(s => s.date === selectedDay) : [];

  return (
    <div className="fade-up" style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: 20 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 14.5 }}>
              <CalendarDays size={16} color="#6366F1" /> {base.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button onClick={() => setMonthOffset(m => m - 1)} className="btn-press" style={{ border: "1px solid #E2E4F0", background: "#fff", borderRadius: 6, cursor: "pointer", padding: "3px 8px" }}>‹</button>
              <button onClick={() => setMonthOffset(m => m + 1)} className="btn-press" style={{ border: "1px solid #E2E4F0", background: "#fff", borderRadius: 6, cursor: "pointer", padding: "3px 8px" }}>›</button>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 5, fontSize: 11, color: "#A0A6BC", marginBottom: 4, textAlign: "center" }}>
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <div key={i}>{d}</div>)}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 5 }}>
            {cells.map((d, i) => {
              if (!d) return <div key={i} />;
              const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
              const min = Math.round((dayMinutes[dateKey] || 0) / 60);
              const intensity = min / maxMin;
              const isToday = dateKey === todayStr();
              const isSelected = dateKey === selectedDay;
              return (
                <button key={i} onClick={() => setSelectedDay(dateKey)} className="btn-press"
                  style={{
                    aspectRatio: "1", border: isSelected ? "2px solid #6366F1" : isToday ? "1px solid #6366F1" : "1px solid transparent",
                    borderRadius: 8, cursor: "pointer", fontSize: 11.5, fontWeight: 600,
                    background: min > 0 ? `rgba(99,102,241,${0.12 + intensity * 0.6})` : "#F5F6FB",
                    color: intensity > 0.55 ? "#fff" : "#4B5069", display: "flex", alignItems: "center", justifyContent: "center"
                  }}>
                  {d}
                </button>
              );
            })}
          </div>
          {selectedDay && (
            <div className="pop" style={{ marginTop: 12, padding: 10, borderRadius: 8, background: "#F8F9FF", fontSize: 12.5 }}>
              <b>{selectedDay}</b> — {fmtMinutes(dayMinutes[selectedDay] || 0)} studied
              {selDaySessions.length > 0 && (
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {selDaySessions.map(s => <li key={s.id}>{s.subjectName}{s.chapterName ? ` · ${s.chapterName}` : ""} — {Math.round(s.durationSec / 60)}m</li>)}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 10 }}>Last 14 days</div>
          <div style={{ width: "100%", height: 180 }}>
            <ResponsiveContainer>
              <BarChart data={last14}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF0F8" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="minutes" fill="#6366F1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 10 }}>Time by subject</div>
          {subjectBreakdown.length === 0 ? <div style={{ fontSize: 12.5, color: "#A0A6BC" }}>No sessions logged yet.</div> : (
            <div style={{ width: "100%", height: 200, display: "flex" }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={subjectBreakdown} dataKey="minutes" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3}>
                    {subjectBreakdown.map((s, i) => <Cell key={i} fill={s.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
            <Layers size={16} color="#6366F1" /> Full syllabus progress
          </div>
          <div style={{ fontSize: 30, fontWeight: 800 }} className="font-display">{allTopics.pct}%</div>
          <div style={{ fontSize: 12.5, color: "#8890A6", marginBottom: 8 }}>{allTopics.done} of {allTopics.total} topics complete</div>
          <div style={{ height: 10, background: "#EEF0F8", borderRadius: 6, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${allTopics.pct}%`, background: `linear-gradient(90deg,#6366F1,${rank.color})`, borderRadius: 6, transition: "width 0.7s ease" }} />
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
            <Award size={16} color={rank.color} /> Rank progression
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 46, height: 46, borderRadius: "50%", background: `${rank.color}18`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Award size={22} color={rank.color} />
            </div>
            <div>
              <div style={{ fontWeight: 700, color: rank.color }}>{rank.name}</div>
              <div style={{ fontSize: 11.5, color: "#8890A6" }}>{nRank ? `${nRank.min - allTopics.pct}% to ${nRank.name}` : "Max rank reached 🎉"}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 3, marginTop: 12 }}>
            {RANKS.map(r => <div key={r.name} style={{ flex: 1, height: 6, borderRadius: 3, background: allTopics.pct >= r.min ? r.color : "#EEF0F8" }} />)}
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}>
            <GraduationCap size={16} color="#8B5CF6" /> HSC GPA 5.00 estimator
          </div>
          <div style={{ fontSize: 12, color: "#8890A6", marginBottom: 10 }}>A motivational estimate from your progress, streak, and focus ratings — not an official prediction.</div>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ position: "relative", width: 76, height: 76 }}>
              <svg width="76" height="76" style={{ transform: "rotate(-90deg)" }}>
                <circle cx="38" cy="38" r="32" stroke="#EEF0F8" strokeWidth="8" fill="none" />
                <circle cx="38" cy="38" r="32" stroke="#8B5CF6" strokeWidth="8" fill="none"
                  strokeDasharray={2 * Math.PI * 32} strokeDashoffset={2 * Math.PI * 32 * (1 - gpaChance / 100)} strokeLinecap="round"
                  style={{ transition: "stroke-dashoffset 0.8s ease" }} />
              </svg>
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 16 }}>{gpaChance}%</div>
            </div>
            <div style={{ fontSize: 12.5, color: "#4B5069" }}>Estimated chance of hitting GPA 5.00, based on {allTopics.pct}% syllabus done{streak > 0 ? ` and a ${streak}-day streak` : ""}.</div>
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
            <Target size={16} color="#10B981" /> Daily goal
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input type="number" min={15} step={15} value={settings.dailyGoalMinutes}
              onChange={e => setSettings(s => ({ ...s, dailyGoalMinutes: Math.max(15, Number(e.target.value) || 15) }))}
              style={{ width: 70, padding: "6px 8px", borderRadius: 7, border: "1px solid #E2E4F0", fontSize: 13 }} />
            <span style={{ fontSize: 13, color: "#8890A6" }}>minutes / day</span>
          </div>
          <div style={{ fontSize: 12, color: "#8890A6", marginTop: 6 }}>Today: {fmtMinutes(totals.todaySec)} of {settings.dailyGoalMinutes}m</div>
        </div>
      </div>
    </div>
  );
}

// ============================== ABOUT TAB ==============================
function AboutTab() {
  const tools = [
    { icon: Clock, title: "Focus timer", desc: "Track study sessions per subject and chapter, with an optional Pomodoro rhythm and a live student-benefit read on your habits." },
    { icon: BookOpen, title: "Syllabus tracker", desc: "Break every subject into chapters and topics, check things off, and watch progress ribbons and ranks climb as you go." },
    { icon: BarChart3, title: "Analytics dashboard", desc: "A calendar heatmap, 14-day trend, subject-by-subject time split, streaks, and a motivational GPA 5.00 estimator." },
    { icon: Shuffle, title: "Draw tool", desc: "Can't decide what to open first? Draw a subject — it's weighted toward whatever you've neglected most." },
    { icon: ListChecks, title: "Daily checkpoints", desc: "Jot down what you want to finish today and check items off as you go, separate from the full syllabus." },
  ];
  return (
    <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="card" style={{ padding: 26 }}>
        <div className="font-display" style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>What Study Ledger is for</div>
        <p style={{ color: "#4B5069", lineHeight: 1.6, fontSize: 14.5 }}>
          Study Ledger is a lightweight companion for exam prep — built for students juggling several subjects at once
          (like HSC candidates covering Physics, Chemistry, Biology, and Bangla). It replaces scattered notebooks and
          timers with one place to log study time, track syllabus coverage chapter by chapter, and see honest analytics
          on where your time actually goes — so you can study smarter, not just longer.
        </p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 14 }}>
        {tools.map((t, i) => {
          const Icon = t.icon;
          return (
            <div key={i} className="card hoverable" style={{ padding: 18, transition: "transform 0.2s ease" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: "#EEF0F8", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon size={16} color="#6366F1" />
                </div>
                <div style={{ fontWeight: 700, fontSize: 14.5 }}>{t.title}</div>
              </div>
              <div style={{ fontSize: 13, color: "#5B6178", lineHeight: 1.5 }}>{t.desc}</div>
            </div>
          );
        })}
      </div>
      <div className="card" style={{ padding: 20, textAlign: "center", background: "#151A2E", color: "#fff" }}>
        <div style={{ fontSize: 12.5, color: "#8890A6" }}>Made by</div>
        <div className="font-display" style={{ fontSize: 18, fontWeight: 700, color: "#A5B4FC" }}>Radean</div>
      </div>
    </div>
  );
}
