"use client"
import { useEffect, useRef, useState } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { supabase } from "../../../lib/supabase"
import QwixxBoard, { qwixxGameFinished, qwixxTotal } from "./QwixxBoard"

type Game = { id: string; type: string; players: string[] }

function generateId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
}
type Score = { player: string; field: string; value: number | null }

type Feld = { id: string; label: string; group: string; max: number; wert?: number }

const KNIFFEL_FELDER: Feld[] = [
  { id: "einser", label: "Einser", group: "oben", max: 5, wert: 1 },
  { id: "zweier", label: "Zweier", group: "oben", max: 10, wert: 2 },
  { id: "dreier", label: "Dreier", group: "oben", max: 15, wert: 3 },
  { id: "vierer", label: "Vierer", group: "oben", max: 20, wert: 4 },
  { id: "fuenfer", label: "Fünfer", group: "oben", max: 25, wert: 5 },
  { id: "sechser", label: "Sechser", group: "oben", max: 30, wert: 6 },
  { id: "dreierpasch", label: "Dreierpasch", group: "unten", max: 30 },
  { id: "viererpasch", label: "Viererpasch", group: "unten", max: 30 },
  { id: "fullhouse", label: "Full House", group: "unten", max: 25 },
  { id: "kleinestrasse", label: "Kleine Straße", group: "unten", max: 30 },
  { id: "grossestrasse", label: "Große Straße", group: "unten", max: 40 },
  { id: "kniffel", label: "Kniffel", group: "unten", max: 50 },
  { id: "chance", label: "Chance", group: "unten", max: 30 },
]

// Felder mit fixem Punktewert — hier wird nur abgehakt, ob erreicht (Punkte = max) oder nicht (0)
const FIX_FELDER = ["fullhouse", "kleinestrasse", "grossestrasse", "kniffel"]

const MAEXCHEN_FELDER: Feld[] = [
  { id: "r1", label: "Runde 1", group: "runden", max: 99 },
  { id: "r2", label: "Runde 2", group: "runden", max: 99 },
  { id: "r3", label: "Runde 3", group: "runden", max: 99 },
  { id: "r4", label: "Runde 4", group: "runden", max: 99 },
  { id: "r5", label: "Runde 5", group: "runden", max: 99 },
  { id: "r6", label: "Runde 6", group: "runden", max: 99 },
  { id: "r7", label: "Runde 7", group: "runden", max: 99 },
  { id: "r8", label: "Runde 8", group: "runden", max: 99 },
]

const DARTS_FELDER: Feld[] = [
  { id: "start", label: "Start (301/501)", group: "info", max: 501 },
  { id: "r1", label: "Runde 1", group: "runden", max: 180 },
  { id: "r2", label: "Runde 2", group: "runden", max: 180 },
  { id: "r3", label: "Runde 3", group: "runden", max: 180 },
  { id: "r4", label: "Runde 4", group: "runden", max: 180 },
  { id: "r5", label: "Runde 5", group: "runden", max: 180 },
  { id: "r6", label: "Runde 6", group: "runden", max: 180 },
  { id: "r7", label: "Runde 7", group: "runden", max: 180 },
  { id: "r8", label: "Runde 8", group: "runden", max: 180 },
  { id: "r9", label: "Runde 9", group: "runden", max: 180 },
  { id: "r10", label: "Runde 10", group: "runden", max: 180 },
]

const PHASE10_PHASEN = [
  "2 Drillinge",
  "1 Drilling + 1 Viererfolge",
  "1 Drilling + 1 Viererfolge",
  "1 Drilling + 1 Viererfolge",
  "1 Viererfolge + 1 Drilling",
  "2 Viererlinge",
  "1 Siebenerfolge",
  "1 Siebenerfolge (gleiche Farbe)",
  "1 Fünfling + 2 Zwillinge",
  "1 Achterfolge",
]

const REGELN: Record<string, { titel: string; abschnitte: { titel: string; text: string }[] }> = {
  kniffel: {
    titel: "Kniffel – Spielregeln",
    abschnitte: [
      { titel: "Ziel", text: "Wer am Ende die meisten Punkte hat, gewinnt." },
      { titel: "Ablauf", text: "Pro Zug darf man bis zu 3-mal würfeln. Nach dem 1. und 2. Wurf dürfen beliebige Würfel zur Seite gelegt und die restlichen neu geworfen werden." },
      { titel: "Obere Sektion", text: "Einser bis Sechser: Nur die jeweiligen Augenzahlen zählen. Wer ≥ 63 Punkte erreicht, bekommt 35 Punkte Bonus." },
      { titel: "Untere Sektion", text: "Dreierpasch (3 gleiche, Summe aller): max. 30 · Viererpasch (4 gleiche, Summe aller): max. 30 · Full House (3+2 gleiche): 25 · Kleine Straße (4 aufeinander): 30 · Große Straße (5 aufeinander): 40 · Kniffel (5 gleiche): 50 · Chance (Summe aller): max. 30" },
    ]
  },
  maexchen: {
    titel: "Mäxchen – Spielregeln",
    abschnitte: [
      { titel: "Ziel", text: "Wer am Ende einer Runde auffliegt, bekommt einen Strich. Wer zuerst eine festgelegte Anzahl Striche hat, scheidet aus. Der letzte Übrigbleibende gewinnt." },
      { titel: "Ablauf", text: "Reihum wird mit 2 Würfeln gewürfelt – verdeckt. Der Spieler schaut das Ergebnis an und nennt einen Wert (wahrheitsgemäß oder als Bluff). Der Wert muss höher sein als der des Vorgängers." },
      { titel: "Werte", text: "31, 32, 41, 42, 43, 51 … 65, 66, 11, 22, 33, 44, 55, 66 (Pasch), 21 = Mäxchen (höchster Wert)." },
      { titel: "Striche", text: "Wer einen Bluff nicht glaubt und falsch liegt, bekommt einen Strich. Wer erwischt wird beim Bluffen, bekommt einen Strich. Beim Mäxchen: Wer es nicht glaubt, bekommt 2 Striche." },
    ]
  },
  phase10: {
    titel: "Phase 10 – Spielregeln",
    abschnitte: [
      { titel: "Ziel", text: "Wer als erster alle 10 Phasen abschließt und dabei die wenigsten Strafpunkte hat, gewinnt." },
      { titel: "Ablauf", text: "Jede Runde versucht jeder Spieler, seine aktuelle Phase zu legen. Wer es schafft, kommt in die nächste Phase. Wer es nicht schafft, bleibt auf derselben Phase." },
      { titel: "Strafpunkte", text: "Am Ende jeder Runde zählen alle Handkarten als Strafpunkte: Karten 1-9 = 5 Pkt, Karten 10-12 = 10 Pkt, Joker = 25 Pkt. Wer die Phase nicht geschafft hat, bekommt trotzdem Punkte." },
      { titel: "Gewinner", text: "Sobald ein Spieler Phase 10 abschließt, endet das Spiel. Bei Gleichstand gewinnt, wer weniger Strafpunkte hat." },
    ]
  },
  darts: {
    titel: "Darts (301/501) – Spielregeln",
    abschnitte: [
      { titel: "Ziel", text: "Jeder Spieler startet mit 301 oder 501 Punkten und muss genau auf 0 kommen." },
      { titel: "Ablauf", text: "Pro Runde wirft jeder Spieler 3 Pfeile. Die Summe der getroffenen Felder wird vom aktuellen Stand abgezogen." },
      { titel: "Double Out", text: "Das letzte Feld muss ein Doppelfeld (äußerer Ring) oder Bull's Eye sein. Wer unter 0 oder auf 1 kommt, wird mit dem Stand vor dem Wurf zurückgesetzt (Bust)." },
      { titel: "Gewinner", text: "Wer zuerst exakt auf 0 kommt (mit Double Out), gewinnt die Runde." },
    ]
  },
  qwixx: {
    titel: "Qwixx – Spielregeln",
    abschnitte: [
      { titel: "Ziel", text: "Kreuze in jeder Farbreihe möglichst viele Zahlen an. Je mehr Kreuze eine Reihe hat, desto mehr Punkte bringt sie." },
      { titel: "Von links nach rechts", text: "Du darfst Zahlen überspringen, aber danach nie wieder zu ihnen zurück. Rot und Gelb steigen von 2 bis 12, Grün und Blau fallen von 12 bis 2." },
      { titel: "Jeder Wurf", text: "Zuerst dürfen alle die Summe der beiden weißen Würfel in einer beliebigen offenen Reihe nutzen. Danach darf nur die aktive Person einen weißen plus einen passenden farbigen Würfel nutzen." },
      { titel: "Reihe schließen", text: "Die letzte Zahl darfst du erst mit mindestens fünf früheren Kreuzen markieren. Dann zählt das Schloss als zusätzliches Kreuz und die Reihe ist für alle geschlossen." },
      { titel: "Fehlwurf & Ende", text: "Kann oder will die aktive Person in beiden Aktionen nichts ankreuzen, erhält sie einen Fehlwurf (−5). Das Spiel endet bei vier Fehlwürfen einer Person oder sobald zwei Farbreihen geschlossen sind." },
    ]
  },
}

function getFelder(type: string) {
  if (type === "maexchen") return MAEXCHEN_FELDER
  if (type === "darts") return DARTS_FELDER
  return KNIFFEL_FELDER
}

function calcObenSumme(scores: Score[], player: string) {
  const oben = ["einser", "zweier", "dreier", "vierer", "fuenfer", "sechser"]
  return oben.reduce((sum, f) => {
    const s = scores.find(s => s.player === player && s.field === f)
    return sum + (s?.value ?? 0)
  }, 0)
}

function calcBonus(scores: Score[], player: string) {
  return calcObenSumme(scores, player) >= 63 ? 35 : 0
}

function calcGesamt(scores: Score[], player: string, type: string) {
  if (type === "kniffel" || type === "yatzy") {
    const felder = getFelder(type)
    const unten = felder.filter(f => f.group === "unten").reduce((sum, f) => {
      const s = scores.find(s => s.player === player && s.field === f.id)
      return sum + (s?.value ?? 0)
    }, 0)
    return calcObenSumme(scores, player) + calcBonus(scores, player) + unten
  }
  return getFelder(type).reduce((sum, f) => {
    const s = scores.find(s => s.player === player && s.field === f.id)
    return sum + (s?.value ?? 0)
  }, 0)
}

export default function SpielSeite() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const setupModus = searchParams.get("setup") === "1"
  const [game, setGame] = useState<Game | null>(null)
  const [scores, setScores] = useState<Score[]>([])
  const [editZelle, setEditZelle] = useState<{ player: string; field: string } | null>(null)
  const [editWert, setEditWert] = useState("")
  const [kopiert, setKopiert] = useState(false)
  const [regelnOffen, setRegelnOffen] = useState(false)
  const [neuSpieler, setNeuSpieler] = useState("")
  const [sieger, setSieger] = useState<string | null>(null)
  const letzterSieger = useRef<string | null>(null)
  const [phase10Modal, setPhase10Modal] = useState(false)
  const [phase10Step, setPhase10Step] = useState(0)
  const [phase10Eingaben, setPhase10Eingaben] = useState<Record<string, { geschafft: boolean; punkte: string }>>({})
  const [obenPicker, setObenPicker] = useState<{ player: string; field: string; label: string; basis: number } | null>(null)
  const [fixPicker, setFixPicker] = useState<{ player: string; field: string; label: string; punkte: number } | null>(null)
  const [neustartLaden, setNeustartLaden] = useState(false)
  const [freiGrenzeEingabe, setFreiGrenzeEingabe] = useState("")


  useEffect(() => {
    letzterSieger.current = null
    setSieger(null)
  }, [id])

  useEffect(() => {
    let active = true

    async function syncGame() {
      const [gameResult, scoreResult] = await Promise.all([
        supabase.from("games").select("*").eq("id", id).single(),
        supabase.from("scores").select("player,field,value").eq("game_id", id),
      ])
      if (!active) return
      const loadedScores = scoreResult.data?.map(d => ({ player: d.player, field: d.field, value: d.value }))
      if (gameResult.data) {
        const scorePlayers = loadedScores
          ? [...new Set(loadedScores.map(score => score.player).filter(player => player !== "__game__"))]
          : []
        setGame({
          ...gameResult.data,
          players: [...new Set([...gameResult.data.players, ...scorePlayers])],
        })
      }
      if (loadedScores) setScores(loadedScores)
    }

    void syncGame()

    const channel = supabase.channel(`game-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "scores", filter: `game_id=eq.${id}` },
        payload => {
          const r = payload.new as { player: string; field: string; value: number }
          setScores(prev => {
            const idx = prev.findIndex(s => s.player === r.player && s.field === r.field)
            if (idx >= 0) { const n = [...prev]; n[idx] = r; return n }
            return [...prev, r]
          })
        })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${id}` },
        payload => {
          const updated = payload.new as Game
          setGame(updated)
        })
      .subscribe()

    // Postgres Changes müssen in Supabase pro Tabelle aktiviert sein. Der kurze
    // Abgleich hält Lobby und Punktestände auch bei unterbrochenem Realtime aktuell.
    const syncInterval = window.setInterval(syncGame, 1500)
    const syncWhenVisible = () => { if (document.visibilityState === "visible") void syncGame() }
    document.addEventListener("visibilitychange", syncWhenVisible)

    return () => {
      active = false
      window.clearInterval(syncInterval)
      document.removeEventListener("visibilitychange", syncWhenVisible)
      void supabase.removeChannel(channel)
    }
  }, [id])

  useEffect(() => {
    const playerName = searchParams.get("player")?.trim()
    if (!game || game.type !== "qwixx" || !playerName) return
    if (game.players.some(name => name.toLocaleLowerCase() === playerName.toLocaleLowerCase())) return

    let active = true
    async function registerPlayer() {
      const { data: latest } = await supabase.from("games").select("players").eq("id", id).single()
      if (!latest || latest.players.some((name: string) => name.toLocaleLowerCase() === playerName!.toLocaleLowerCase())) {
        if (active && latest) setGame(current => current ? { ...current, players: latest.players } : current)
        return
      }
      if (latest.players.length >= 6) return
      const players = [...latest.players, playerName!]
      const { data: updated, error } = await supabase.from("games").update({ players }).eq("id", id).select("players")
      if (!error && updated?.length === 1 && active) {
        setGame(current => current ? { ...current, players: updated[0].players } : current)
      }
    }
    void registerPlayer()
    return () => { active = false }
  }, [game, id, searchParams])

  useEffect(() => {
    if (game?.type !== "qwixx") return
    const nextRound = scores.find(score => score.player === "__game__" && score.field.startsWith("qwixx_next_"))
    const nextGameId = nextRound?.field.slice("qwixx_next_".length)
    const playerName = searchParams.get("player")?.trim()
    if (!nextGameId || !playerName) return
    router.replace(`/spiel/${nextGameId}?player=${encodeURIComponent(playerName)}`)
  }, [game?.type, router, scores, searchParams])

  useEffect(() => {
    if (!game || setupModus) return
    const felder = getFelder(game.type)
    const isK = game.type === "kniffel" || game.type === "yatzy"
    const isD = game.type === "darts"
    const isM = game.type === "maexchen"
    let gefunden: string | null = null
    if (isD) {
      const startWert = scores.find(s => s.player === "__game__" && s.field === "start")?.value ?? null
      if (startWert !== null) {
        gefunden = game.players.find(p => {
          const geworfen = scores.filter(s => s.player === p && s.field.startsWith("w")).reduce((sum, s) => sum + (s.value ?? 0), 0)
          return startWert - geworfen === 0
        }) ?? null
      }
    } else if (isM) {
      const maxVal = scores.find(s => s.player === "__game__" && s.field === "maxstriche")?.value ?? null
      if (maxVal !== null) {
        const nochDrin = game.players.filter(p => scores.filter(s => s.player === p && s.field.startsWith("strich")).length < maxVal)
        if (nochDrin.length === 1 && game.players.length - nochDrin.length >= 1) gefunden = nochDrin[0]
      }
    } else if (isK) {
      const alleFelderIds = felder.map(f => f.id)
      const alleFilled = game.players.every(p => alleFelderIds.every(fid => scores.some(s => s.player === p && s.field === fid)))
      if (alleFilled) {
        gefunden = game.players.reduce((best, p) => calcGesamt(scores, p, game.type) > calcGesamt(scores, best, game.type) ? p : best)
      }
    }
    if (!gefunden && game.type === "phase10") {
      const fertig = game.players.filter(p => (scores.find(s => s.player === p && s.field === "phase")?.value ?? 1) >= 11)
      if (fertig.length > 0) {
        gefunden = fertig.reduce((best, p) =>
          (scores.find(s => s.player === p && s.field === "punkte")?.value ?? 0) <
          (scores.find(s => s.player === best && s.field === "punkte")?.value ?? 0) ? p : best
        )
      }
    }
    if (!gefunden && game.type === "qwixx" && qwixxGameFinished(scores, game.players)) {
      gefunden = game.players.reduce((best, p) => qwixxTotal(scores, p) > qwixxTotal(scores, best) ? p : best)
    }
    if (!gefunden && game.type === "frei") {
      const grenze = scores.find(s => s.player === "__game__" && s.field === "frei_grenze")?.value ?? null
      if (grenze !== null) {
        gefunden = game.players.find(player => scores
          .filter(score => score.player === player && score.field.startsWith("frei_"))
          .reduce((sum, score) => sum + (score.value ?? 0), 0) >= grenze) ?? null
      }
    }
    if (gefunden && gefunden !== letzterSieger.current) {
      letzterSieger.current = gefunden
      setSieger(gefunden)
    }
  }, [scores, game, setupModus])

  function getWert(player: string, field: string) {
    return scores.find(s => s.player === player && s.field === field)?.value ?? null
  }

  async function feldWertSetzen(player: string, field: string, val: number) {
    const existing = scores.find(s => s.player === player && s.field === field)
    if (existing) {
      await supabase.from("scores").update({ value: val, updated_at: new Date().toISOString() })
        .eq("game_id", id).eq("player", player).eq("field", field)
    } else {
      await supabase.from("scores").insert({ game_id: id, player, field, value: val })
    }
    setScores(prev => {
      const idx = prev.findIndex(s => s.player === player && s.field === field)
      if (idx >= 0) { const n = [...prev]; n[idx] = { player, field, value: val }; return n }
      return [...prev, { player, field, value: val }]
    })
  }

  async function speichern() {
    if (!editZelle) return
    const val = parseInt(editWert)
    if (isNaN(val)) { setEditZelle(null); return }
    const { player, field } = editZelle
    if (field === "__darts__") {
      await dartsWurfSpeichern(player, val)
    } else if (field === "__frei__") {
      await freiPunkteEintragen(player, val)
    } else {
      await feldWertSetzen(player, field, val)
    }
    setEditZelle(null)
    setEditWert("")
  }

  async function neustart() {
    if (!game) return
    setNeustartLaden(true)
    const neueId = generateId()
    const { error } = await supabase.from("games").insert({ id: neueId, type: game.type, players: game.players })
    if (error) { setNeustartLaden(false); return }
    if (game.type === "qwixx") {
      const { error: signalError } = await supabase.from("scores").insert({
        game_id: id,
        player: "__game__",
        field: `qwixx_next_${neueId}`,
        value: 1,
      })
      if (signalError) { setNeustartLaden(false); return }
      const playerName = searchParams.get("player")?.trim()
      if (playerName) router.replace(`/spiel/${neueId}?player=${encodeURIComponent(playerName)}`)
      return
    }
    router.push(`/spiel/${neueId}?setup=1`)
  }

  async function idKopieren() {
    await navigator.clipboard.writeText(id)
    setKopiert(true)
    setTimeout(() => setKopiert(false), 2000)
  }

  if (!game) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
      <p style={{ color: "var(--muted)" }}>Spiel wird geladen…</p>
    </div>
  )

  const felder = getFelder(game.type)
  const isKniffel = game.type === "kniffel" || game.type === "yatzy"
  const isDarts = game.type === "darts"
  const isMaexchen = game.type === "maexchen"
  const isPhase10 = game.type === "phase10"
  const isQwixx = game.type === "qwixx"
  const isFrei = game.type === "frei"
  const obenFelder = felder.filter(f => f.group === "oben")
  const untenFelder = felder.filter(f => f.group === "unten" || f.group === "runden" || f.group === "info")

  const spielName = { frei: "Freies Spiel 🔢", qwixx: "Qwixx ❌", kniffel: "Kniffel 🎲", maexchen: "Mäxchen 🎰", darts: "Darts 🎳", phase10: "Phase 10 🃏" }[game.type] ?? game.type

  function freiGrenze() {
    return scores.find(s => s.player === "__game__" && s.field === "frei_grenze")?.value ?? null
  }
  function freiEintraege(player: string) {
    return scores.filter(s => s.player === player && s.field.startsWith("frei_")).sort((a, b) => a.field.localeCompare(b.field))
  }
  function freiGesamt(player: string) {
    return freiEintraege(player).reduce((sum, score) => sum + (score.value ?? 0), 0)
  }
  async function freiGrenzeSetzen(wert: number) {
    await feldWertSetzen("__game__", "frei_grenze", wert)
  }
  async function freiPunkteEintragen(player: string, wert: number) {
    const eintraege = freiEintraege(player)
    const field = `frei_${String(eintraege.length + 1).padStart(4, "0")}`
    await supabase.from("scores").insert({ game_id: id, player, field, value: wert })
    setScores(prev => [...prev, { player, field, value: wert }])
  }
  async function freiLetztenEntfernen(player: string) {
    const eintraege = freiEintraege(player)
    const letzter = eintraege.at(-1)
    if (!letzter) return
    await supabase.from("scores").delete().eq("game_id", id).eq("player", player).eq("field", letzter.field)
    setScores(prev => prev.filter(score => !(score.player === player && score.field === letzter.field)))
  }

  function dartsStartWert() {
    return scores.find(s => s.player === "__game__" && s.field === "start")?.value ?? null
  }
  function dartsWuerfe(player: string) {
    return scores.filter(s => s.player === player && s.field.startsWith("w")).sort((a, b) => a.field.localeCompare(b.field))
  }
  function dartsRest(player: string) {
    const start = dartsStartWert()
    if (start === null) return null
    const geworfen = dartsWuerfe(player).reduce((sum, s) => sum + (s.value ?? 0), 0)
    return start - geworfen
  }
  async function dartsWurfSpeichern(player: string, wert: number) {
    const wuerfe = dartsWuerfe(player)
    const feldId = `w${wuerfe.length + 1}`
    await supabase.from("scores").insert({ game_id: id, player, field: feldId, value: wert })
    setScores(prev => [...prev, { player, field: feldId, value: wert }])
  }
  async function dartsStartSetzen(wert: number) {
    const existing = scores.find(s => s.player === "__game__" && s.field === "start")
    if (existing) {
      await supabase.from("scores").update({ value: wert }).eq("game_id", id).eq("player", "__game__").eq("field", "start")
      setScores(prev => prev.map(s => s.player === "__game__" && s.field === "start" ? { ...s, value: wert } : s))
    } else {
      await supabase.from("scores").insert({ game_id: id, player: "__game__", field: "start", value: wert })
      setScores(prev => [...prev, { player: "__game__", field: "start", value: wert }])
    }
  }
  async function dartsWurfLoeschen(player: string) {
    const wuerfe = dartsWuerfe(player)
    if (wuerfe.length === 0) return
    const last = wuerfe[wuerfe.length - 1]
    await supabase.from("scores").delete().eq("game_id", id).eq("player", player).eq("field", last.field)
    setScores(prev => prev.filter(s => !(s.player === player && s.field === last.field)))
  }
  function maexchenMaxStriche() {
    return scores.find(s => s.player === "__game__" && s.field === "maxstriche")?.value ?? null
  }
  async function maexchenMaxStricheSetzen(wert: number) {
    const existing = scores.find(s => s.player === "__game__" && s.field === "maxstriche")
    if (existing) {
      await supabase.from("scores").update({ value: wert }).eq("game_id", id).eq("player", "__game__").eq("field", "maxstriche")
      setScores(prev => prev.map(s => s.player === "__game__" && s.field === "maxstriche" ? { ...s, value: wert } : s))
    } else {
      await supabase.from("scores").insert({ game_id: id, player: "__game__", field: "maxstriche", value: wert })
      setScores(prev => [...prev, { player: "__game__", field: "maxstriche", value: wert }])
    }
  }

  function maexchenStriche(player: string) {
    return scores.filter(s => s.player === player && s.field.startsWith("strich")).length
  }
  async function maexchenStrichGeben(player: string) {
    const anzahl = maexchenStriche(player)
    const feldId = `strich${anzahl + 1}`
    await supabase.from("scores").insert({ game_id: id, player, field: feldId, value: 1 })
    setScores(prev => [...prev, { player, field: feldId, value: 1 }])
  }
  async function maexchenStrichEntfernen(player: string) {
    const anzahl = maexchenStriche(player)
    if (anzahl <= 0) return
    const feldId = `strich${anzahl}`
    await supabase.from("scores").delete().eq("game_id", id).eq("player", player).eq("field", feldId)
    setScores(prev => prev.filter(s => !(s.player === player && s.field === feldId)))
  }

  function p10Phase(player: string) {
    return scores.find(s => s.player === player && s.field === "phase")?.value ?? 1
  }
  function p10Punkte(player: string) {
    return scores.find(s => s.player === player && s.field === "punkte")?.value ?? 0
  }
  async function p10RundeAbschliessen(player: string, phaseDone: boolean, strafpunkte: number) {
    const aktPhase = p10Phase(player)
    const aktPunkte = p10Punkte(player)
    const neuPhase = phaseDone ? Math.min(aktPhase + 1, 11) : aktPhase
    const neuPunkte = aktPunkte + strafpunkte

    const hasPhase = scores.some(s => s.player === player && s.field === "phase")
    const hasPunkte = scores.some(s => s.player === player && s.field === "punkte")

    if (hasPhase) {
      await supabase.from("scores").update({ value: neuPhase }).eq("game_id", id).eq("player", player).eq("field", "phase")
    } else {
      await supabase.from("scores").insert({ game_id: id, player, field: "phase", value: neuPhase })
    }
    if (hasPunkte) {
      await supabase.from("scores").update({ value: neuPunkte }).eq("game_id", id).eq("player", player).eq("field", "punkte")
    } else {
      await supabase.from("scores").insert({ game_id: id, player, field: "punkte", value: neuPunkte })
    }
    setScores(prev => {
      let n = [...prev]
      const pi = n.findIndex(s => s.player === player && s.field === "phase")
      if (pi >= 0) n[pi] = { ...n[pi], value: neuPhase }; else n.push({ player, field: "phase", value: neuPhase })
      const pki = n.findIndex(s => s.player === player && s.field === "punkte")
      if (pki >= 0) n[pki] = { ...n[pki], value: neuPunkte }; else n.push({ player, field: "punkte", value: neuPunkte })
      return n
    })
  }

  async function spielerHinzufuegen() {
    const name = neuSpieler.trim()
    if (!name || !game) return
    const neueListe = [...game.players, name]
    await supabase.from("games").update({ players: neueListe }).eq("id", id)
    setGame({ ...game, players: neueListe })
    setNeuSpieler("")
  }
  async function spielStarten() {
    if (isFrei) {
      const grenze = Number.parseInt(freiGrenzeEingabe, 10)
      if (!Number.isFinite(grenze) || grenze <= 0) return
      await freiGrenzeSetzen(grenze)
    }
    router.push(`/spiel/${id}`)
  }

  function ermittleSieger(): string | null {
    if (!game || setupModus) return null
    if (isDarts) {
      return game.players.find(p => dartsRest(p) === 0) ?? null
    }
    if (isMaexchen) {
      const max = maexchenMaxStriche()
      if (max === null) return null
      const nochDrin = game.players.filter(p => (maexchenStriche(p) as number) < max)
      if (nochDrin.length === 1 && game.players.length - nochDrin.length >= 1) return nochDrin[0]
      return null
    }
    if (isKniffel) {
      const alleFelderIds = felder.map(f => f.id)
      const alleFilled = game.players.every(p => alleFelderIds.every(fid => scores.some(s => s.player === p && s.field === fid)))
      if (!alleFilled) return null
      return game.players.reduce((best, p) => calcGesamt(scores, p, game.type) > calcGesamt(scores, best, game.type) ? p : best)
    }
    return null
  }

  const KONFETTI_FARBEN = ["#2d6a4f", "#c9a96e", "#f4a261", "#e76f51", "#264653", "#a8dadc", "#457b9d"]
  const konfettiPartikel = Array.from({ length: 60 }, (_, i) => ({
    id: i,
    left: `${Math.random() * 100}%`,
    color: KONFETTI_FARBEN[i % KONFETTI_FARBEN.length],
    duration: `${2 + Math.random() * 2}s`,
    delay: `${Math.random() * 1.5}s`,
    size: `${8 + Math.random() * 8}px`,
    borderRadius: Math.random() > 0.5 ? "50%" : "2px",
  }))

  return (
    <main style={{ backgroundColor: "var(--bg)", minHeight: "100vh", padding: "16px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", maxWidth: "900px", margin: "0 auto 20px" }}>
        <div>
          <h1 style={{ fontSize: "20px", fontWeight: 700 }}>{spielName}</h1>
          <a href="/" style={{ fontSize: "13px", color: "var(--muted)", textDecoration: "none" }}>← Neues Spiel</a>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <button onClick={() => setRegelnOffen(true)} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", backgroundColor: "var(--card)", border: "1.5px solid var(--border)", borderRadius: "10px", cursor: "pointer", fontSize: "14px", fontWeight: 600 }}>
            ℹ️ Regeln
          </button>
          <button onClick={idKopieren} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 14px", backgroundColor: "var(--card)", border: "1.5px solid var(--border)", borderRadius: "10px", cursor: "pointer", fontSize: "14px", fontWeight: 600 }}>
            🔗 {kopiert ? "Kopiert!" : id}
          </button>
        </div>
      </div>

      {/* Setup / Lobby */}
      {setupModus && (
        <div style={{ maxWidth: "480px", margin: "0 auto" }}>
          <div style={{ backgroundColor: "var(--card)", borderRadius: "16px", padding: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)", marginBottom: "16px" }}>
            <h2 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "16px" }}>Spieler</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "16px" }}>
              {game.players.map((p, i) => (
                <div key={i} style={{ padding: "10px 14px", backgroundColor: "var(--bg)", borderRadius: "10px", fontSize: "15px", fontWeight: 500 }}>
                  {p}
                </div>
              ))}
            </div>
            {game.players.length < 6 && (
              <div style={{ display: "flex", gap: "8px" }}>
                <input value={neuSpieler} onChange={e => setNeuSpieler(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && spielerHinzufuegen()}
                  placeholder="Spieler hinzufügen"
                  style={{ flex: 1, padding: "10px 12px", border: "1.5px solid var(--border)", borderRadius: "10px", fontSize: "15px", backgroundColor: "#fff", outline: "none" }} />
                <button onClick={spielerHinzufuegen} disabled={!neuSpieler.trim()}
                  style={{ padding: "10px 16px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "10px", fontSize: "15px", fontWeight: 600, cursor: "pointer", opacity: neuSpieler.trim() ? 1 : 0.4 }}>
                  +
                </button>
              </div>
            )}
          </div>

          {isMaexchen && (
            <div style={{ backgroundColor: "var(--card)", borderRadius: "16px", padding: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)", marginBottom: "16px" }}>
              <h2 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "4px" }}>Striche bis raus</h2>
              <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "14px" }}>Wer diese Zahl erreicht, fliegt raus</p>
              <div style={{ display: "flex", gap: "10px" }}>
                {[3, 5, 7].map(v => (
                  <button key={v} onClick={() => maexchenMaxStricheSetzen(v)}
                    style={{ flex: 1, padding: "14px", backgroundColor: maexchenMaxStriche() === v ? "var(--primary)" : "var(--bg)", color: maexchenMaxStriche() === v ? "#fff" : "var(--text)", border: maexchenMaxStriche() === v ? "none" : "1.5px solid var(--border)", borderRadius: "10px", fontSize: "18px", fontWeight: 700, cursor: "pointer" }}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isDarts && (
            <div style={{ backgroundColor: "var(--card)", borderRadius: "16px", padding: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)", marginBottom: "16px" }}>
              <h2 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "4px" }}>Startwert</h2>
              <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "14px" }}>Gilt für alle Spieler</p>
              <div style={{ display: "flex", gap: "10px" }}>
                {[301, 501].map(v => (
                  <button key={v} onClick={() => dartsStartSetzen(v)}
                    style={{ flex: 1, padding: "14px", backgroundColor: dartsStartWert() === v ? "var(--primary)" : "var(--bg)", color: dartsStartWert() === v ? "#fff" : "var(--text)", border: dartsStartWert() === v ? "none" : "1.5px solid var(--border)", borderRadius: "10px", fontSize: "18px", fontWeight: 700, cursor: "pointer" }}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isFrei && (
            <div style={{ backgroundColor: "var(--card)", borderRadius: "16px", padding: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)", marginBottom: "16px" }}>
              <h2 style={{ fontSize: "16px", fontWeight: 700, marginBottom: "4px" }}>Zielpunktzahl</h2>
              <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "14px" }}>Wer diese Grenze zuerst erreicht, gewinnt.</p>
              <input value={freiGrenzeEingabe} onChange={event => setFreiGrenzeEingabe(event.target.value.replace(/\D/g, ""))}
                type="text" inputMode="numeric" pattern="[0-9]*" placeholder="Grenze eingeben"
                style={{ width: "100%", padding: "14px", fontSize: "20px", textAlign: "center", fontWeight: 700, border: "2px solid var(--primary)", borderRadius: "12px", outline: "none", boxSizing: "border-box" }} />
            </div>
          )}

          {(() => {
            const freiGrenzeUngueltig = isFrei && (!freiGrenzeEingabe || Number.parseInt(freiGrenzeEingabe, 10) <= 0)
            const gesperrt = (isDarts && dartsStartWert() === null) || (isMaexchen && maexchenMaxStriche() === null) || freiGrenzeUngueltig
            const hinweis = isDarts ? "Bitte zuerst Startwert wählen" : isMaexchen ? "Bitte zuerst Striche-Limit wählen" : "Bitte zuerst eine Zielpunktzahl eingeben"
            return (
              <>
                <button onClick={spielStarten} disabled={gesperrt}
                  style={{ width: "100%", padding: "16px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "12px", fontSize: "16px", fontWeight: 700, cursor: gesperrt ? "default" : "pointer", opacity: gesperrt ? 0.4 : 1 }}>
                  Spiel starten →
                </button>
                {gesperrt && <p style={{ textAlign: "center", fontSize: "13px", color: "var(--muted)", marginTop: "10px" }}>{hinweis}</p>}
              </>
            )
          })()}
        </div>
      )}

      {/* Darts Ansicht */}
      {isQwixx && !setupModus && <QwixxBoard gameId={id} playerName={searchParams.get("player") ?? ""} players={game.players} scores={scores} setScores={setScores} />}

      {/* Freies Spiel */}
      {isFrei && !setupModus && (
        <div style={{ maxWidth: "520px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ textAlign: "center", color: "var(--muted)", fontSize: "13px" }}>Ziel: <strong style={{ color: "var(--primary)" }}>{freiGrenze()} Punkte</strong></div>
          {game.players.map(player => {
            const gesamt = freiGesamt(player)
            const eintraege = freiEintraege(player)
            const gewonnen = freiGrenze() !== null && gesamt >= freiGrenze()!
            return (
              <section key={player} style={{ backgroundColor: "var(--card)", borderRadius: "16px", padding: "20px", border: gewonnen ? "2px solid #16a34a" : "1.5px solid var(--border)", boxShadow: "0 1px 4px rgba(0,0,0,.06)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                  <div><strong style={{ fontSize: "17px" }}>{player}</strong>{gewonnen && <p style={{ color: "#16a34a", fontSize: "13px", fontWeight: 700 }}>🏆 Ziel erreicht</p>}</div>
                  <strong style={{ fontSize: "38px", color: gewonnen ? "#16a34a" : "var(--primary)" }}>{gesamt}</strong>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button onClick={() => { setEditZelle({ player, field: "__frei__" }); setEditWert("") }} disabled={gewonnen}
                    style={{ flex: 1, padding: "13px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "10px", fontSize: "15px", fontWeight: 700, cursor: gewonnen ? "default" : "pointer", opacity: gewonnen ? .45 : 1 }}>Punkte eintragen</button>
                  {eintraege.length > 0 && <button onClick={() => freiLetztenEntfernen(player)} aria-label={`Letzte Eingabe von ${player} zurücknehmen`}
                    style={{ padding: "13px 16px", backgroundColor: "#fff", border: "1.5px solid var(--border)", borderRadius: "10px", fontSize: "16px", cursor: "pointer" }}>↩</button>}
                </div>
                {eintraege.length > 0 && <p style={{ marginTop: "10px", color: "var(--muted)", fontSize: "12px" }}>Letzte Eingabe: +{eintraege.at(-1)?.value}</p>}
              </section>
            )
          })}
          <p style={{ textAlign: "center", fontSize: "12px", color: "var(--muted)" }}>Änderungen sind sofort für alle sichtbar</p>
        </div>
      )}

      {/* Darts Ansicht */}
      {isDarts && !setupModus && (
        <div style={{ maxWidth: "600px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "16px" }}>
          {game.players.map(p => {
            const start = dartsStartWert()
            const rest = dartsRest(p)
            const wuerfe = dartsWuerfe(p)
            const gewonnen = rest === 0
            return (
              <div key={p} style={{ backgroundColor: "var(--card)", borderRadius: "16px", padding: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)", border: gewonnen ? "2px solid #16a34a" : "1.5px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
                  <div>
                    <p style={{ fontSize: "16px", fontWeight: 700, color: "var(--text)" }}>{p}</p>
                    {gewonnen && <p style={{ fontSize: "13px", color: "#16a34a", fontWeight: 600 }}>🏆 Gewonnen!</p>}
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ fontSize: "48px", fontWeight: 800, color: gewonnen ? "#16a34a" : rest !== null && rest <= 50 ? "#dc2626" : "var(--primary)", lineHeight: 1 }}>
                      {rest !== null ? rest : "—"}
                    </p>
                    {start !== null && <p style={{ fontSize: "12px", color: "var(--muted)" }}>von {start}</p>}
                  </div>
                </div>
                {!gewonnen && (
                  <div>
                    <div style={{ display: "flex", gap: "8px", marginBottom: wuerfe.length > 0 ? "12px" : "0" }}>
                      <button onClick={() => { setEditZelle({ player: p, field: "__darts__" }); setEditWert("") }}
                        style={{ flex: 1, padding: "12px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "10px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}>
                        + Wurf eintragen
                      </button>
                      {wuerfe.length > 0 && (
                        <button onClick={() => dartsWurfLoeschen(p)}
                          style={{ padding: "12px 14px", backgroundColor: "#fff", border: "1.5px solid var(--border)", borderRadius: "10px", fontSize: "15px", cursor: "pointer" }}>
                          ↩
                        </button>
                      )}
                    </div>
                    {wuerfe.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        {wuerfe.map((w, i) => (
                          <span key={i} style={{ fontSize: "13px", backgroundColor: "var(--primary-light)", color: "var(--primary)", padding: "3px 8px", borderRadius: "6px", fontWeight: 600 }}>
                            -{w.value}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
          <p style={{ textAlign: "center", fontSize: "12px", color: "var(--muted)" }}>
            Änderungen sind sofort für alle sichtbar
          </p>
        </div>
      )}

      {/* Mäxchen Ansicht */}
      {isMaexchen && !setupModus && (
        <div style={{ maxWidth: "480px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "14px" }}>
          {game.players.map(p => {
            const striche = maexchenStriche(p) as number
            const max = maexchenMaxStriche() as number | null
            const raus = max !== null && striche >= max
            return (
              <div key={p} style={{ backgroundColor: "var(--card)", borderRadius: "16px", padding: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)", border: raus ? "2px solid #dc2626" : "1.5px solid var(--border)", opacity: raus ? 0.7 : 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: raus ? "8px" : "16px" }}>
                  <div>
                    <p style={{ fontSize: "17px", fontWeight: 700, color: raus ? "#dc2626" : "var(--text)" }}>{p}</p>
                    {raus && <p style={{ fontSize: "13px", color: "#dc2626", fontWeight: 600 }}>💀 Rausgeflogen</p>}
                  </div>
                  <div style={{ display: "flex", gap: "5px", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end", maxWidth: "55%" }}>
                    {Array.from({ length: striche }).map((_, i) => (
                      <span key={i} style={{ fontSize: "20px", lineHeight: 1, color: raus ? "#dc2626" : "var(--text)" }}>|</span>
                    ))}
                    {striche === 0 && <span style={{ fontSize: "13px", color: "var(--muted)" }}>keine Striche</span>}
                    {max !== null && <span style={{ fontSize: "12px", color: "var(--muted)", marginLeft: "4px" }}>/ {max}</span>}
                  </div>
                </div>
                {!raus && (
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button onClick={() => maexchenStrichGeben(p)}
                      style={{ flex: 1, padding: "12px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "10px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}>
                      + Strich
                    </button>
                    {striche > 0 && (
                      <button onClick={() => maexchenStrichEntfernen(p)}
                        style={{ padding: "12px 14px", backgroundColor: "#fff", border: "1.5px solid var(--border)", borderRadius: "10px", fontSize: "15px", cursor: "pointer" }}>
                        ↩
                      </button>
                    )}
                  </div>
                )}
                {raus && striche > 0 && (
                  <button onClick={() => maexchenStrichEntfernen(p)}
                    style={{ padding: "8px 14px", backgroundColor: "#fff", border: "1.5px solid var(--border)", borderRadius: "10px", fontSize: "13px", cursor: "pointer", color: "var(--muted)" }}>
                    ↩ Strich zurück
                  </button>
                )}
              </div>
            )
          })}
          <p style={{ textAlign: "center", fontSize: "12px", color: "var(--muted)" }}>
            Änderungen sind sofort für alle sichtbar
          </p>
        </div>
      )}

      {/* Phase 10 Ansicht */}
      {isPhase10 && !setupModus && (
        <div style={{ maxWidth: "480px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "14px" }}>
          {game.players.map(p => {
            const phase = p10Phase(p) as number
            const punkte = p10Punkte(p) as number
            const fertig = phase > 10
            return (
              <div key={p} style={{ backgroundColor: "var(--card)", borderRadius: "16px", padding: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.06)", border: fertig ? "2px solid #16a34a" : "1.5px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "14px" }}>
                  <div>
                    <p style={{ fontSize: "17px", fontWeight: 700, color: fertig ? "#16a34a" : "var(--text)" }}>{p}</p>
                    {fertig
                      ? <p style={{ fontSize: "13px", color: "#16a34a", fontWeight: 600 }}>🏆 Alle Phasen geschafft!</p>
                      : <p style={{ fontSize: "12px", color: "var(--muted)", marginTop: "2px" }}>{PHASE10_PHASEN[phase - 1]}</p>
                    }
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ fontSize: "13px", color: "var(--muted)" }}>Strafpunkte</p>
                    <p style={{ fontSize: "24px", fontWeight: 800, color: "var(--text)", lineHeight: 1 }}>{punkte}</p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "3px" }}>
                  {Array.from({ length: 10 }, (_, i) => (
                    <div key={i} style={{ flex: 1, height: "6px", borderRadius: "3px", backgroundColor: i < phase - 1 ? "var(--primary)" : i === phase - 1 && !fertig ? "#a8dadc" : "var(--border)" }} />
                  ))}
                </div>
                {!fertig && <p style={{ fontSize: "13px", fontWeight: 600, color: "var(--primary)", marginTop: "8px" }}>Phase {phase} / 10</p>}
              </div>
            )
          })}

          {game.players.some(p => (p10Phase(p) as number) <= 10) && (
            <button onClick={() => {
              const init: Record<string, { geschafft: boolean; punkte: string }> = {}
              game.players.forEach(p => { init[p] = { geschafft: false, punkte: "" } })
              setPhase10Eingaben(init)
              setPhase10Step(0)
              setPhase10Modal(true)
            }} style={{ padding: "16px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "12px", fontSize: "16px", fontWeight: 600, cursor: "pointer" }}>
              Runde abschließen
            </button>
          )}

          <p style={{ textAlign: "center", fontSize: "12px", color: "var(--muted)" }}>
            Änderungen sind sofort für alle sichtbar
          </p>
        </div>
      )}

      {/* Tabelle (Kniffel / Yatzy) */}
      {!isDarts && !isMaexchen && !isPhase10 && !isQwixx && !isFrei && !setupModus && (
      <div style={{ maxWidth: "900px", margin: "0 auto", overflowX: "auto" }}>
        <table style={{ width: "100%", minWidth: `${160 + game.players.length * 90}px`, borderCollapse: "collapse", backgroundColor: "var(--card)", borderRadius: "16px", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
          <thead>
            <tr style={{ backgroundColor: "var(--primary)" }}>
              <th style={{ padding: "12px 16px", textAlign: "left", color: "#fff", fontSize: "14px", fontWeight: 600, width: "160px" }}>Feld</th>
              {game.players.map(p => (
                <th key={p} style={{ padding: "12px 16px", textAlign: "center", color: "#fff", fontSize: "14px", fontWeight: 600 }}>{p}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Obere Felder */}
            {isKniffel && obenFelder.map((feld, i) => (
              <tr key={feld.id} style={{ backgroundColor: i % 2 === 0 ? "#fff" : "#f9f7f4" }}>
                <td style={{ padding: "10px 16px", fontSize: "14px", color: "var(--text)", fontWeight: 500, borderBottom: "1px solid var(--border)" }}>{feld.label}</td>
                {game.players.map(p => {
                  const val = getWert(p, feld.id)
                  return (
                    <td key={p} style={{ padding: "6px", textAlign: "center", borderBottom: "1px solid var(--border)" }}>
                      <button onClick={() => setObenPicker({ player: p, field: feld.id, label: feld.label, basis: feld.wert ?? 1 })}
                        style={{ minWidth: "50px", padding: "6px 10px", backgroundColor: val !== null ? "var(--primary-light)" : "transparent", border: val !== null ? "none" : "1.5px dashed var(--border)", borderRadius: "8px", cursor: "pointer", fontSize: "15px", fontWeight: 600, color: val !== null ? "var(--primary)" : "var(--muted)" }}>
                        {val !== null ? val : "—"}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}

            {/* Zwischensumme oben */}
            {isKniffel && (
              <>
                <tr style={{ backgroundColor: "#f0fdf4" }}>
                  <td style={{ padding: "10px 16px", fontSize: "13px", color: "var(--primary)", fontWeight: 600, borderBottom: "1px solid var(--border)" }}>Summe oben</td>
                  {game.players.map(p => (
                    <td key={p} style={{ textAlign: "center", fontSize: "14px", fontWeight: 700, color: "var(--primary)", borderBottom: "1px solid var(--border)" }}>
                      {calcObenSumme(scores, p)} / 63
                    </td>
                  ))}
                </tr>
                <tr style={{ backgroundColor: "#f0fdf4" }}>
                  <td style={{ padding: "10px 16px", fontSize: "13px", color: "var(--primary)", fontWeight: 600, borderBottom: "1px solid var(--border)" }}>Bonus (+35)</td>
                  {game.players.map(p => (
                    <td key={p} style={{ textAlign: "center", fontSize: "14px", fontWeight: 700, color: calcBonus(scores, p) > 0 ? "#16a34a" : "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                      {calcBonus(scores, p) > 0 ? "+35 ✓" : "—"}
                    </td>
                  ))}
                </tr>
              </>
            )}

            {/* Untere Felder / Runden */}
            {untenFelder.map((feld, i) => (
              <tr key={feld.id} style={{ backgroundColor: i % 2 === 0 ? "#fff" : "#f9f7f4" }}>
                <td style={{ padding: "10px 16px", fontSize: "14px", color: "var(--text)", fontWeight: 500, borderBottom: "1px solid var(--border)" }}>{feld.label}</td>
                {game.players.map(p => {
                  const val = getWert(p, feld.id)
                  const istFix = isKniffel && FIX_FELDER.includes(feld.id)
                  return (
                    <td key={p} style={{ padding: "6px", textAlign: "center", borderBottom: "1px solid var(--border)" }}>
                      <button onClick={() => {
                        if (istFix) setFixPicker({ player: p, field: feld.id, label: feld.label, punkte: feld.max })
                        else { setEditZelle({ player: p, field: feld.id }); setEditWert(val?.toString() ?? "") }
                      }}
                        style={{ minWidth: "50px", padding: "6px 10px", backgroundColor: val !== null ? "var(--primary-light)" : "transparent", border: val !== null ? "none" : "1.5px dashed var(--border)", borderRadius: "8px", cursor: "pointer", fontSize: "15px", fontWeight: 600, color: val !== null ? "var(--primary)" : "var(--muted)" }}>
                        {val !== null ? val : "—"}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}

            {/* Gesamtsumme */}
            <tr style={{ backgroundColor: "var(--primary)" }}>
              <td style={{ padding: "12px 16px", fontSize: "15px", fontWeight: 700, color: "#fff" }}>Gesamt</td>
              {game.players.map(p => (
                <td key={p} style={{ textAlign: "center", fontSize: "18px", fontWeight: 800, color: "#fff" }}>
                  {calcGesamt(scores, p, game.type)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>

        <p style={{ textAlign: "center", fontSize: "12px", color: "var(--muted)", marginTop: "16px" }}>
          Tippe auf ein Feld um einen Wert einzutragen · Änderungen sind sofort für alle sichtbar
        </p>
      </div>
      )}

      {/* Regeln Modal */}
      {regelnOffen && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.4)", zIndex: 50, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div style={{ backgroundColor: "#fff", width: "100%", maxWidth: "480px", borderRadius: "20px 20px 0 0", padding: "24px", maxHeight: "80vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <h2 style={{ fontSize: "18px", fontWeight: 700, color: "var(--text)" }}>
                {REGELN[game.type]?.titel ?? "Spielregeln"}
              </h2>
              <button onClick={() => setRegelnOffen(false)} style={{ fontSize: "20px", background: "none", border: "none", cursor: "pointer", color: "var(--muted)", lineHeight: 1 }}>✕</button>
            </div>
            {REGELN[game.type]?.abschnitte.map((a, i) => (
              <div key={i} style={{ marginBottom: "16px" }}>
                <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--primary)", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>{a.titel}</p>
                <p style={{ fontSize: "14px", color: "var(--text)", lineHeight: 1.6 }}>{a.text}</p>
              </div>
            ))}
            <button onClick={() => setRegelnOffen(false)} style={{ width: "100%", padding: "12px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "10px", fontSize: "15px", fontWeight: 600, cursor: "pointer", marginTop: "8px" }}>
              Schließen
            </button>
          </div>
        </div>
      )}

      {/* Gewinner Overlay */}
      {sieger && (
        <div onClick={() => setSieger(null)} style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.6)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {konfettiPartikel.map(p => (
            <div key={p.id} className="konfetti-partikel" style={{ left: p.left, top: "-12px", backgroundColor: p.color, width: p.size, height: p.size, borderRadius: p.borderRadius, animationDuration: p.duration, animationDelay: p.delay }} />
          ))}
          <div className="sieger-karte" onClick={e => e.stopPropagation()} style={{ backgroundColor: "#fff", borderRadius: "24px", padding: "40px 32px", textAlign: "center", maxWidth: "320px", width: "90%", boxShadow: "0 20px 60px rgba(0,0,0,0.3)" }}>
            <div style={{ fontSize: "64px", marginBottom: "8px" }}>🏆</div>
            <p style={{ fontSize: "14px", fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "8px" }}>Gewinner</p>
            <h2 style={{ fontSize: "36px", fontWeight: 800, color: "var(--primary)", marginBottom: "24px" }}>{sieger}</h2>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={() => setSieger(null)} style={{ flex: 1, padding: "12px 20px", backgroundColor: "#fff", color: "var(--text)", border: "1.5px solid var(--border)", borderRadius: "12px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}>
                🎉 Weiter
              </button>
              <button onClick={neustart} disabled={neustartLaden} style={{ flex: 1, padding: "12px 20px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "12px", fontSize: "15px", fontWeight: 600, cursor: "pointer", opacity: neustartLaden ? 0.6 : 1 }}>
                {neustartLaden ? "…" : "🔄 Nochmal spielen"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Phase 10 Runde-Modal */}
      {phase10Modal && (() => {
        const aktiveSpieler = game.players.filter(p => (p10Phase(p) as number) <= 10)
        const spieler = aktiveSpieler[phase10Step]
        if (!spieler) return null
        const eingabe = phase10Eingaben[spieler] ?? { geschafft: false, punkte: "" }
        const istLetzter = phase10Step === aktiveSpieler.length - 1
        return (
          <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.4)", zIndex: 50, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
            <div style={{ backgroundColor: "#fff", width: "100%", maxWidth: "400px", borderRadius: "20px 20px 0 0", padding: "24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                <p style={{ fontSize: "17px", fontWeight: 700 }}>Runde abschließen</p>
                <p style={{ fontSize: "13px", color: "var(--muted)" }}>{phase10Step + 1} / {aktiveSpieler.length}</p>
              </div>
              <p style={{ fontSize: "20px", fontWeight: 800, color: "var(--primary)", marginBottom: "4px" }}>{spieler}</p>
              <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "20px" }}>Phase {p10Phase(spieler)}: {PHASE10_PHASEN[(p10Phase(spieler) as number) - 1]}</p>

              <button onClick={() => setPhase10Eingaben(prev => ({ ...prev, [spieler]: { ...eingabe, geschafft: !eingabe.geschafft } }))}
                style={{ width: "100%", display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px", border: `2px solid ${eingabe.geschafft ? "var(--primary)" : "var(--border)"}`, borderRadius: "12px", backgroundColor: eingabe.geschafft ? "var(--primary-light)" : "#fff", cursor: "pointer", marginBottom: "16px" }}>
                <span style={{ width: "22px", height: "22px", borderRadius: "6px", border: `2px solid ${eingabe.geschafft ? "var(--primary)" : "var(--border)"}`, backgroundColor: eingabe.geschafft ? "var(--primary)" : "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {eingabe.geschafft && <span style={{ color: "#fff", fontSize: "14px", fontWeight: 700 }}>✓</span>}
                </span>
                <span style={{ fontSize: "15px", fontWeight: 600, color: eingabe.geschafft ? "var(--primary)" : "var(--text)" }}>Phase geschafft!</span>
              </button>

              <p style={{ fontSize: "14px", fontWeight: 600, marginBottom: "8px" }}>Strafpunkte</p>
              <input value={eingabe.punkte} onChange={e => setPhase10Eingaben(prev => ({ ...prev, [spieler]: { ...eingabe, punkte: e.target.value } }))}
                type="text" inputMode="numeric" pattern="[0-9]*" placeholder="0" autoFocus
                style={{ width: "100%", padding: "12px", fontSize: "20px", textAlign: "center", fontWeight: 700, border: "1.5px solid var(--border)", borderRadius: "10px", outline: "none", boxSizing: "border-box", marginBottom: "16px" }} />

              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={() => setPhase10Modal(false)} style={{ flex: 1, padding: "12px", border: "1.5px solid var(--border)", borderRadius: "10px", backgroundColor: "#fff", fontSize: "15px", cursor: "pointer" }}>Abbrechen</button>
                <button onClick={async () => {
                  if (istLetzter) {
                    for (const sp of aktiveSpieler) {
                      const e = phase10Eingaben[sp] ?? { geschafft: false, punkte: "" }
                      await p10RundeAbschliessen(sp, e.geschafft, parseInt(e.punkte) || 0)
                    }
                    setPhase10Modal(false)
                  } else {
                    setPhase10Step(s => s + 1)
                  }
                }} style={{ flex: 2, padding: "12px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "10px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}>
                  {istLetzter ? "Bestätigen" : "Weiter →"}
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Oben-Picker (Einser–Sechser): Vielfache antippen statt eintippen */}
      {obenPicker && (
        <div onClick={() => setObenPicker(null)} style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.3)", zIndex: 50, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div onClick={e => e.stopPropagation()} style={{ backgroundColor: "#fff", width: "100%", maxWidth: "400px", borderRadius: "20px 20px 0 0", padding: "24px" }}>
            <p style={{ fontSize: "16px", fontWeight: 600, marginBottom: "4px" }}>{obenPicker.label} — {obenPicker.player}</p>
            <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "16px" }}>Wie oft gewürfelt?</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px", marginBottom: "12px" }}>
              {[1, 2, 3, 4, 5, 6].map(n => {
                const wert = n * obenPicker.basis
                return (
                  <button key={n} onClick={async () => { await feldWertSetzen(obenPicker.player, obenPicker.field, wert); setObenPicker(null) }}
                    style={{ padding: "18px 8px", backgroundColor: "var(--primary-light)", border: "none", borderRadius: "12px", fontSize: "20px", fontWeight: 700, color: "var(--primary)", cursor: "pointer" }}>
                    {wert}
                  </button>
                )
              })}
            </div>
            <button onClick={async () => { await feldWertSetzen(obenPicker.player, obenPicker.field, 0); setObenPicker(null) }}
              style={{ width: "100%", padding: "12px", backgroundColor: "#fff", border: "1.5px solid var(--border)", borderRadius: "10px", fontSize: "14px", fontWeight: 600, color: "var(--muted)", cursor: "pointer", marginBottom: "10px" }}>
              0 — Streichen
            </button>
            <button onClick={() => setObenPicker(null)} style={{ width: "100%", padding: "10px", background: "none", border: "none", fontSize: "14px", color: "var(--muted)", cursor: "pointer" }}>Abbrechen</button>
          </div>
        </div>
      )}

      {/* Fix-Picker (Full House, Kleine/Große Straße, Kniffel): nur abhaken */}
      {fixPicker && (
        <div onClick={() => setFixPicker(null)} style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.3)", zIndex: 50, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div onClick={e => e.stopPropagation()} style={{ backgroundColor: "#fff", width: "100%", maxWidth: "400px", borderRadius: "20px 20px 0 0", padding: "24px" }}>
            <p style={{ fontSize: "16px", fontWeight: 600, marginBottom: "16px" }}>{fixPicker.label} — {fixPicker.player}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <button onClick={async () => { await feldWertSetzen(fixPicker.player, fixPicker.field, fixPicker.punkte); setFixPicker(null) }}
                style={{ padding: "16px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "12px", fontSize: "16px", fontWeight: 700, cursor: "pointer" }}>
                ✓ Erreicht — {fixPicker.punkte} Punkte
              </button>
              <button onClick={async () => { await feldWertSetzen(fixPicker.player, fixPicker.field, 0); setFixPicker(null) }}
                style={{ padding: "16px", backgroundColor: "#fff", border: "1.5px solid var(--border)", borderRadius: "12px", fontSize: "16px", fontWeight: 600, color: "var(--text)", cursor: "pointer" }}>
                ✗ Nicht erreicht — 0 Punkte
              </button>
            </div>
            <button onClick={() => setFixPicker(null)} style={{ width: "100%", padding: "10px", background: "none", border: "none", fontSize: "14px", color: "var(--muted)", cursor: "pointer", marginTop: "10px" }}>Abbrechen</button>
          </div>
        </div>
      )}

      {/* Edit Modal Overlay */}
      {editZelle && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.3)", zIndex: 50, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div style={{ backgroundColor: "#fff", width: "100%", maxWidth: "400px", borderRadius: "20px 20px 0 0", padding: "24px" }}>
            <p style={{ fontSize: "16px", fontWeight: 600, marginBottom: "4px" }}>
              {editZelle.field === "__darts__" ? `Wurf — ${editZelle.player}` : editZelle.field === "__frei__" ? `Punkte — ${editZelle.player}` : `${felder.find(f => f.id === editZelle.field)?.label} — ${editZelle.player}`}
            </p>
            <p style={{ fontSize: "13px", color: "var(--muted)", marginBottom: "16px" }}>
              {editZelle.field === "__darts__" ? "Erzielte Punkte dieses Wurfs" : editZelle.field === "__frei__" ? "Erzielte Punkte manuell eingeben" : "Punkte eintragen"}
            </p>
            <input autoFocus value={editWert} onChange={e => setEditWert(e.target.value.replace(/\D/g, ""))}
              onKeyDown={e => e.key === "Enter" && speichern()}
              type="text" inputMode="numeric" pattern="[0-9]*" placeholder="0"
              style={{ width: "100%", padding: "14px", fontSize: "24px", textAlign: "center", fontWeight: 700, border: "2px solid var(--primary)", borderRadius: "12px", outline: "none", boxSizing: "border-box" }} />
            <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
              <button onClick={() => setEditZelle(null)} style={{ flex: 1, padding: "12px", border: "1.5px solid var(--border)", borderRadius: "10px", backgroundColor: "#fff", fontSize: "15px", cursor: "pointer" }}>Abbrechen</button>
              <button onClick={speichern} style={{ flex: 2, padding: "12px", backgroundColor: "var(--primary)", color: "#fff", border: "none", borderRadius: "10px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}>Speichern</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
