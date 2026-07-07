"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../lib/supabase"

const SPIELE = [
  { id: "kniffel", name: "Kniffel", emoji: "🎲", beschreibung: "Klassiker mit 13 Würfelkombinationen" },
  { id: "yatzy", name: "Yatzy", emoji: "🎯", beschreibung: "Skandinavische Variante von Kniffel" },
  { id: "maexchen", name: "Mäxchen", emoji: "🎰", beschreibung: "Bluffen & Runden überleben" },
  { id: "darts", name: "Darts", emoji: "🎳", beschreibung: "301 / 501 — wer zuerst auf 0 kommt" },
  { id: "phase10", name: "Phase 10", emoji: "🃏", beschreibung: "Wer zuerst alle 10 Phasen schafft" },
]

function generateId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
}

export default function Home() {
  const router = useRouter()
  const [schritt, setSchritt] = useState<"start" | "spiel" | "spieler" | "beitreten">("start")
  const [gewaehltes, setGewaehltes] = useState("")
  const [spieler, setSpieler] = useState(["", ""])
  const [beitretenId, setBeitretenId] = useState("")
  const [laden, setLaden] = useState(false)
  const [fehler, setFehler] = useState("")

  async function spielErstellen() {
    const aktiv = spieler.filter(s => s.trim())
    if (aktiv.length < 2) { setFehler("Mindestens 2 Spieler nötig"); return }
    setLaden(true)
    const id = generateId()
    const { error } = await supabase.from("games").insert({ id, type: gewaehltes, players: aktiv })
    if (error) { setFehler(error.message); setLaden(false); return }
    router.push(`/spiel/${id}?setup=1`)
  }

  async function spielBeitreten() {
    const id = beitretenId.trim().toUpperCase()
    if (!id) return
    setLaden(true)
    const { data, error } = await supabase.from("games").select("id").eq("id", id).single()
    if (error || !data) { setFehler("Spiel nicht gefunden"); setLaden(false); return }
    router.push(`/spiel/${id}?setup=1`)
  }

  return (
    <main style={{ backgroundColor: "var(--bg)", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px" }}>
      <div style={{ width: "100%", maxWidth: "480px" }}>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "40px" }}>
          <div style={{ fontSize: "48px", marginBottom: "12px" }}>🎲</div>
          <h1 style={{ fontSize: "28px", fontWeight: 700, color: "var(--text)" }}>Spielzettel</h1>
          <p style={{ fontSize: "14px", color: "var(--muted)", marginTop: "6px" }}>Digitaler Zettel für euren Spieleabend</p>
        </div>

        {/* Start */}
        {schritt === "start" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <button onClick={() => setSchritt("spiel")} style={{ padding: "16px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "12px", fontSize: "16px", fontWeight: 600, cursor: "pointer" }}>
              Neues Spiel starten
            </button>
            <button onClick={() => setSchritt("beitreten")} style={{ padding: "16px", backgroundColor: "var(--card)", color: "var(--text)", border: "1.5px solid var(--border)", borderRadius: "12px", fontSize: "16px", fontWeight: 600, cursor: "pointer" }}>
              Spiel beitreten
            </button>
          </div>
        )}

        {/* Spiel wählen */}
        {schritt === "spiel" && (
          <div>
            <h2 style={{ fontSize: "18px", fontWeight: 600, marginBottom: "16px" }}>Welches Spiel?</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "20px" }}>
              {SPIELE.map(s => (
                <button key={s.id} onClick={() => { setGewaehltes(s.id); setSchritt("spieler") }}
                  style={{ display: "flex", alignItems: "center", gap: "14px", padding: "14px 16px", backgroundColor: gewaehltes === s.id ? "var(--primary-light)" : "var(--card)", border: gewaehltes === s.id ? "2px solid var(--primary)" : "1.5px solid var(--border)", borderRadius: "12px", cursor: "pointer", textAlign: "left" }}>
                  <span style={{ fontSize: "28px" }}>{s.emoji}</span>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: "15px", color: "var(--text)" }}>{s.name}</p>
                    <p style={{ fontSize: "12px", color: "var(--muted)" }}>{s.beschreibung}</p>
                  </div>
                </button>
              ))}
            </div>
            <button onClick={() => setSchritt("start")} style={{ fontSize: "14px", color: "var(--muted)", background: "none", border: "none", cursor: "pointer" }}>← Zurück</button>
          </div>
        )}

        {/* Spieler eintragen */}
        {schritt === "spieler" && (
          <div>
            <h2 style={{ fontSize: "18px", fontWeight: 600, marginBottom: "4px" }}>Spieler eintragen</h2>
            <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "16px" }}>Mindestens 2, maximal 6 Spieler</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
              {spieler.map((s, i) => (
                <input key={i} value={s} onChange={e => { const n = [...spieler]; n[i] = e.target.value; setSpieler(n) }}
                  placeholder={`Spieler ${i + 1}`}
                  style={{ padding: "12px 14px", border: "1.5px solid var(--border)", borderRadius: "10px", fontSize: "15px", backgroundColor: "var(--card)", outline: "none" }} />
              ))}
            </div>
            {spieler.length < 6 && (
              <button onClick={() => setSpieler([...spieler, ""])} style={{ fontSize: "14px", color: "var(--primary)", background: "none", border: "none", cursor: "pointer", marginBottom: "16px" }}>
                + Spieler hinzufügen
              </button>
            )}
            {fehler && <p style={{ color: "red", fontSize: "13px", marginBottom: "10px" }}>{fehler}</p>}
            <button onClick={spielErstellen} disabled={laden}
              style={{ width: "100%", padding: "14px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "12px", fontSize: "16px", fontWeight: 600, cursor: "pointer" }}>
              {laden ? "Wird erstellt…" : "Spiel erstellen →"}
            </button>
            <button onClick={() => setSchritt("spiel")} style={{ fontSize: "14px", color: "var(--muted)", background: "none", border: "none", cursor: "pointer", marginTop: "12px" }}>← Zurück</button>
          </div>
        )}

        {/* Beitreten */}
        {schritt === "beitreten" && (
          <div>
            <h2 style={{ fontSize: "18px", fontWeight: 600, marginBottom: "8px" }}>Spiel beitreten</h2>
            <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "16px" }}>Gib die 6-stellige Spiel-ID ein</p>
            <input value={beitretenId} onChange={e => setBeitretenId(e.target.value.toUpperCase())}
              placeholder="z.B. KNF482" maxLength={6}
              style={{ width: "100%", padding: "14px", border: "1.5px solid var(--border)", borderRadius: "10px", fontSize: "20px", textAlign: "center", letterSpacing: "6px", fontWeight: 700, backgroundColor: "var(--card)", outline: "none", marginBottom: "12px", boxSizing: "border-box" }} />
            {fehler && <p style={{ color: "red", fontSize: "13px", marginBottom: "10px" }}>{fehler}</p>}
            <button onClick={spielBeitreten} disabled={laden || beitretenId.length < 6}
              style={{ width: "100%", padding: "14px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "12px", fontSize: "16px", fontWeight: 600, cursor: "pointer", opacity: beitretenId.length < 6 ? 0.5 : 1 }}>
              {laden ? "Suche…" : "Beitreten →"}
            </button>
            <button onClick={() => { setSchritt("start"); setFehler("") }} style={{ fontSize: "14px", color: "var(--muted)", background: "none", border: "none", cursor: "pointer", marginTop: "12px" }}>← Zurück</button>
          </div>
        )}
      </div>
    </main>
  )
}
