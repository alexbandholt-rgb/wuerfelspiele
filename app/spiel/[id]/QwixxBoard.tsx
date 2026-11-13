"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { supabase } from "../../../lib/supabase"

type Score = { player: string; field: string; value: number | null }

type Props = {
  gameId: string
  playerName: string
  players: string[]
  scores: Score[]
  setScores: React.Dispatch<React.SetStateAction<Score[]>>
}

const ROWS = [
  { id: "red", label: "Rot", color: "#d94a44", values: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
  { id: "yellow", label: "Gelb", color: "#e5a91b", values: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
  { id: "green", label: "Grün", color: "#31935b", values: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2] },
  { id: "blue", label: "Blau", color: "#3975ae", values: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2] },
] as const

const SCORE_TABLE = [0, 1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66, 78]

function bitCount(value: number) {
  let n = value
  let count = 0
  while (n) { count += n & 1; n >>>= 1 }
  return count
}

function lastMarked(mask: number) {
  for (let i = 10; i >= 0; i--) if (mask & (1 << i)) return i
  return -1
}

function scoreForMask(mask: number) {
  const crosses = bitCount(mask) + ((mask & (1 << 10)) ? 1 : 0)
  return SCORE_TABLE[Math.min(crosses, 12)]
}

export function qwixxTotal(scores: Score[], player: string) {
  const rows = ROWS.reduce((sum, row) => {
    const mask = scores.find(s => s.player === player && s.field === `qwixx_${row.id}`)?.value ?? 0
    return sum + scoreForMask(mask)
  }, 0)
  const penalties = scores.find(s => s.player === player && s.field === "qwixx_penalties")?.value ?? 0
  return rows - penalties * 5
}

export function qwixxGameFinished(scores: Score[], players: string[]) {
  const lockedRows = ROWS.filter(row => players.some(player => {
    const mask = scores.find(s => s.player === player && s.field === `qwixx_${row.id}`)?.value ?? 0
    return Boolean(mask & (1 << 10)) && bitCount(mask) >= 6
  })).length
  const fourPenalties = players.some(player => (scores.find(s => s.player === player && s.field === "qwixx_penalties")?.value ?? 0) >= 4)
  return lockedRows >= 2 || fourPenalties
}

export default function QwixxBoard({ gameId, playerName, players, scores, setScores }: Props) {
  // Der persönliche Link ist die verlässliche Identität dieses Geräts. Direkt nach
  // dem Beitritt kann die separat geladene Spielerliste noch kurz veraltet sein.
  const player = playerName.trim()
  const [confirmRow, setConfirmRow] = useState<string | null>(null)

  useEffect(() => {
    if (!player) return
    let active = true
    async function ensureMembership() {
      const { data } = await supabase.from("scores")
        .select("field")
        .eq("game_id", gameId)
        .eq("player", player)
        .eq("field", "qwixx_member")
        .limit(1)
      if (!active || data?.length) return
      await supabase.from("scores").insert({ game_id: gameId, player, field: "qwixx_member", value: 1 })
    }
    void ensureMembership()
    return () => { active = false }
  }, [gameId, player])

  const locked = useMemo(() => new Set<string>(ROWS.filter(row => players.some(p => {
    const mask = scores.find(s => s.player === p && s.field === `qwixx_${row.id}`)?.value ?? 0
    return Boolean(mask & (1 << 10)) && bitCount(mask) >= 6
  })).map(row => row.id)), [players, scores])

  async function write(field: string, value: number) {
    if (!player) return
    const exists = scores.some(s => s.player === player && s.field === field)
    const query = exists
      ? supabase.from("scores").update({ value, updated_at: new Date().toISOString() }).eq("game_id", gameId).eq("player", player).eq("field", field)
      : supabase.from("scores").insert({ game_id: gameId, player, field, value })
    const { error } = await query
    if (error) return
    setScores(prev => {
      const index = prev.findIndex(s => s.player === player && s.field === field)
      if (index < 0) return [...prev, { player, field, value }]
      const next = [...prev]
      next[index] = { player, field, value }
      return next
    })
  }

  async function mark(rowId: string, index: number) {
    const field = `qwixx_${rowId}`
    const mask = scores.find(s => s.player === player && s.field === field)?.value ?? 0
    const last = lastMarked(mask)
    if (index === last) {
      await write(field, mask & ~(1 << index))
      return
    }
    if (index <= last || locked.has(rowId)) return
    if (index === 10 && bitCount(mask) < 5) return
    if (index === 10 && confirmRow !== rowId) {
      setConfirmRow(rowId)
      return
    }
    setConfirmRow(null)
    await write(field, mask | (1 << index))
  }

  if (!player) return (
    <div className="qwixx-shell">
      <section className="qwixx-card qwixx-identify">
        <div className="qwixx-logo">QWIXX</div>
        <h2>Öffne deinen eigenen Zettel</h2>
        <p>Gehe zurück und tritt mit Spielcode und deinem Namen bei.</p>
        <Link href="/">Zur Startseite</Link>
      </section>
    </div>
  )

  const penalties = scores.find(s => s.player === player && s.field === "qwixx_penalties")?.value ?? 0
  const finished = qwixxGameFinished(scores, players)

  return (
    <div className="qwixx-shell">
      <div className="qwixx-topline">
        <div><span>Dein Zettel</span><strong>{player}</strong></div>
        <span>Spielcode {gameId}</span>
      </div>

      <section className="qwixx-players" aria-label="Spieler im Spiel">
        <span>{players.length} {players.length === 1 ? "Person" : "Personen"}</span>
        <div>{players.map(name => <strong key={name} className={name === player ? "current" : ""}>{name}{name === player ? " · du" : ""}</strong>)}</div>
      </section>

      {finished && <div className="qwixx-finished">🏁 Spiel beendet</div>}

      <section className="qwixx-card qwixx-sheet">
        <div className="qwixx-sheet-head">
          <div><span className="qwixx-logo">QWIXX</span><small>Tippen statt ankreuzen</small></div>
          <strong>{qwixxTotal(scores, player)} <small>Punkte</small></strong>
        </div>

        <div className="qwixx-rows">
          {ROWS.map(row => {
            const field = `qwixx_${row.id}`
            const mask = scores.find(s => s.player === player && s.field === field)?.value ?? 0
            const last = lastMarked(mask)
            const rowLocked = locked.has(row.id)
            return (
              <div key={row.id} className="qwixx-row-wrap">
                <div className="qwixx-row" style={{ "--row": row.color } as React.CSSProperties}>
                  {row.values.map((value, index) => {
                    const marked = Boolean(mask & (1 << index))
                    const skipped = !marked && index < last
                    const forbidden = rowLocked || (index === 10 && bitCount(mask) < 5)
                    return <button key={index} onClick={() => mark(row.id, index)} disabled={(forbidden || skipped) && !marked} className={`${marked ? "marked" : ""} ${skipped ? "skipped" : ""}`} aria-label={`${row.label} ${value}${marked ? ", angekreuzt" : ""}`}>
                      <span>{value}</span>{marked && <b>×</b>}
                    </button>
                  })}
                  <div className={`qwixx-lock ${rowLocked ? "locked" : ""}`}>{rowLocked ? "🔒" : "🔓"}</div>
                </div>
                {confirmRow === row.id && <div className="qwixx-confirm">
                  <span>Reihe schließen? Das gilt sofort für alle.</span>
                  <button onClick={() => mark(row.id, 10)}>Ja, schließen</button>
                  <button onClick={() => setConfirmRow(null)}>Nein</button>
                </div>}
              </div>
            )
          })}
        </div>

        <div className="qwixx-score-legend" aria-label="Punkteübersicht">
          {SCORE_TABLE.slice(1).map((score, index) => <span key={score}><b>{index + 1}×</b>{score}</span>)}
        </div>

        <div className="qwixx-penalties">
          <div><strong>Fehlwürfe</strong><small>je −5 Punkte</small></div>
          <div className="qwixx-penalty-boxes">
            {[0, 1, 2, 3].map(i => <button key={i} onClick={() => write("qwixx_penalties", i < penalties ? i : i + 1)} className={i < penalties ? "active" : ""}>{i < penalties ? "×" : ""}</button>)}
          </div>
        </div>
        <div className="qwixx-total-row">
          {ROWS.map(row => {
            const mask = scores.find(s => s.player === player && s.field === `qwixx_${row.id}`)?.value ?? 0
            return <span key={row.id} style={{ "--row": row.color } as React.CSSProperties}>{scoreForMask(mask)}</span>
          })}
          <i>−</i><span className="penalty-total">{penalties * 5}</span><i>=</i><strong>{qwixxTotal(scores, player)}</strong>
        </div>
        <p className="qwixx-hint">Letztes Kreuz erneut antippen = rückgängig</p>
      </section>

      <p className="qwixx-live">● Änderungen sind sofort für alle sichtbar</p>
    </div>
  )
}
