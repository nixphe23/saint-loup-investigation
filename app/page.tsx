"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  Activity, BookOpen, ClipboardList, Crosshair, Crown, Flag, LockKeyhole,
  MapPin, MessageSquare, Radio, Shield, Users, Zap
} from "lucide-react";

type Team = { id: string; name: string; players: number; step: number; score: number; color: string };
type Player = { id: string; pseudo: string; team_id: string; lat: number | null; lng: number | null; updated_at: string };

const initialTeams: Team[] = [
  { id: "veilleurs", name: "Les Veilleurs", players: 0, step: 1, score: 0, color: "#e34b4b" },
  { id: "corbeaux", name: "Les Corbeaux", players: 0, step: 1, score: 0, color: "#9b8cff" },
  { id: "silencieux", name: "Les Silencieux", players: 0, step: 1, score: 0, color: "#e5ad58" },
  { id: "fantomes", name: "Les Fantômes", players: 0, step: 1, score: 0, color: "#66b6a4" }
];

const clues = [
  { n: "01", title: "Le dernier message", text: "Un message effacé a été récupéré. Il mentionne un rendez-vous qui n'a jamais eu lieu.", hint: "Regardez attentivement l'heure inscrite sur le relevé." },
  { n: "02", title: "Le témoignage", text: "Un témoin affirme avoir entendu deux personnes se disputer au sujet d'un document.", hint: "Comparez les déclarations et repérez la contradiction." },
  { n: "03", title: "Le registre", text: "Une ligne du registre a été modifiée. L'encre utilisée n'est pas la même.", hint: "Cherchez qui avait accès au registre." },
  { n: "04", title: "La photographie", text: "Sur une photographie, un détail ne correspond pas à la version officielle.", hint: "Observez l'arrière-plan." },
  { n: "05", title: "Le code", text: "Un message codé indique le prochain élément à examiner.", hint: "Le code utilise une logique de correspondance." },
  { n: "06", title: "Le testament", text: "Une version provisoire du testament a disparu.", hint: "Le mobile se trouve dans ce qui devait changer." },
  { n: "07", title: "La preuve finale", text: "Rassemblez les éléments et désignez le responsable fictif.", hint: "Une seule personne avait à la fois le mobile et l'accès." }
];

export default function Home() {
  const [pseudo, setPseudo] = useState("");
  const [gameCode, setGameCode] = useState("LOUP2026");
  const [teamId, setTeamId] = useState("veilleurs");
  const [joined, setJoined] = useState(false);
  const [screen, setScreen] = useState("Accueil");
  const [teams, setTeams] = useState(initialTeams);
  const [activeClue, setActiveClue] = useState(0);
  const [notes, setNotes] = useState("");
  const [answer, setAnswer] = useState("");
  const [admin, setAdmin] = useState(false);
  const [gps, setGps] = useState(false);
  const [position, setPosition] = useState<{lat:number;lng:number}|null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [notice, setNotice] = useState("Bienvenue dans l'enquête.");

  const team = teams.find(t => t.id === teamId) ?? teams[0];
  const sortedTeams = useMemo(() => [...teams].sort((a,b) => b.score-a.score), [teams]);

  useEffect(() => {const client = supabase;
if (!client) return;
    if (!joined || !supabase) return;
    const channel = client.channel(`game-${gameCode}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "players" }, payload => {
        if (payload.eventType === "DELETE") {
          setPlayers(old => old.filter(p => p.id !== (payload.old as Player).id));
        } else {
          const p = payload.new as Player;
          setPlayers(old => [...old.filter(x => x.id !== p.id), p]);
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "teams" }, () => refreshTeams())
      .subscribe();
    refreshPlayers();
    refreshTeams();
    return () => { void client.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined, gameCode]);

  async function refreshTeams() {
    if (!supabase) return;
    const { data } = await supabase.from("teams").select("*").eq("game_code", gameCode);
    if (data?.length) setTeams(data.map(t => ({id:t.id, name:t.name, players:t.player_count ?? 0, step:t.current_step ?? 1, score:t.score ?? 0, color:t.color ?? "#e34b4b"})));
  }
  async function refreshPlayers() {
    if (!supabase) return;
    const { data } = await supabase.from("players").select("*").eq("game_code", gameCode);
    if (data) setPlayers(data as Player[]);
  }

  async function joinGame() {
    if (!pseudo.trim() || !gameCode.trim()) { setNotice("Entre un pseudo et un code de partie."); return; }
    if (isSupabaseConfigured && supabase) {
      const { data: existing } = await supabase.from("players").select("id").eq("game_code", gameCode).eq("team_id", teamId);
      if ((existing?.length ?? 0) >= 5) { setNotice("Cette équipe est complète (5 joueurs maximum)."); return; }
      const { error } = await supabase.from("players").insert({ game_code: gameCode, pseudo: pseudo.trim(), team_id: teamId });
      if (error) { setNotice(`Connexion impossible : ${error.message}`); return; }
      await refreshTeams();
    } else {
      setTeams(old => old.map(t => t.id === teamId ? {...t, players: Math.min(5,t.players+1)} : t));
    }
    setJoined(true);
    setNotice(`Bienvenue ${pseudo.trim()} — ${team.name}.`);
  }

  function enableGps() {
    if (!navigator.geolocation) { setNotice("La géolocalisation n'est pas disponible sur cet appareil."); return; }
    navigator.geolocation.watchPosition(async p => {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
      setPosition(pos);
      setGps(true);
      if (supabase && joined) {
        await supabase.from("players").update({ lat: pos.lat, lng: pos.lng, updated_at: new Date().toISOString() })
          .eq("game_code", gameCode).eq("pseudo", pseudo.trim());
      }
    }, () => setNotice("Position non autorisée. Tu peux jouer sans partager ta position."), { enableHighAccuracy: true, maximumAge: 10000 });
  }

  async function completeStep() {
    const next = Math.min(7, (team.step || 1) + 1);
    const updated = teams.map(t => t.id === teamId ? {...t, step: next, score: t.score + 100} : t);
    setTeams(updated);
    if (supabase) await supabase.from("teams").update({ current_step: next, score: team.score + 100 }).eq("game_code", gameCode).eq("id", teamId);
    setNotice("Étape validée ! 100 points ajoutés.");
  }

  function stopGps() { setGps(false); setPosition(null); setNotice("Partage de position arrêté sur cet appareil."); }

  const nav = [
    ["Accueil", Radio], ["Carte", MapPin], ["Indices", BookOpen],
    ["Réponses", ClipboardList], ["Classement", Crown], ["Admin", Shield]
  ] as const;

  if (!joined) return (
    <main className="entry">
      <div className="entry-card">
        <div className="brand-mark"><Crosshair size={30}/></div>
        <p className="eyebrow">DOSSIER CONFIDENTIEL · JEU FICTIF</p>
        <h1>SAINT-LOUP<br/><span>INVESTIGATION</span></h1>
        <p className="muted">L'AFFAIRE DES OUBLIÉS</p>
        <div className="field"><label>PSEUDO</label><input value={pseudo} onChange={e=>setPseudo(e.target.value)} placeholder="Ton nom d'enquêteur"/></div>
        <div className="field"><label>CODE DE PARTIE</label><input value={gameCode} onChange={e=>setGameCode(e.target.value.toUpperCase())} placeholder="Ex. LOUP2026"/></div>
        <div className="field"><label>TON ÉQUIPE</label><select value={teamId} onChange={e=>setTeamId(e.target.value)}>{initialTeams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
        <button className="primary full" onClick={joinGame}>REJOINDRE L'ENQUÊTE <span>→</span></button>
        <p className="tiny"><LockKeyhole size={12}/> Le partage GPS est facultatif et peut être arrêté à tout moment.</p>
        <p className="tiny status">{isSupabaseConfigured ? "Mode connecté configuré" : "Mode aperçu — connexion multi-joueurs à configurer"}</p>
      </div>
    </main>
  );

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-small"><Crosshair size={22}/><div><b>SAINT-LOUP</b><span>INVESTIGATION</span></div></div>
        <div className="live"><i/> {isSupabaseConfigured ? "EN LIGNE" : "APERÇU LOCAL"}</div>
      </header>
      <section className="welcome">
        <div><p className="eyebrow">DOSSIER N° 0826 · {gameCode}</p><h1>Bonsoir, {pseudo}.</h1><p className="muted">Chaque indice vous rapproche de la vérité.</p></div>
        <div className="team-pill" style={{borderColor:team.color}}><Users size={15}/>{team.name}</div>
      </section>
      <div className="notice"><Activity size={16}/>{notice}</div>
      <nav className="nav">{nav.map(([name,Icon])=><button key={name} className={screen===name?"selected":""} onClick={()=>{if(name==="Admin"&&!admin){setAdmin(true);setNotice("Espace administrateur de démonstration.");}setScreen(name);}}><Icon size={17}/><span>{name}</span></button>)}</nav>

      {screen==="Accueil" && <section className="content">
        <div className="hero-panel"><div><p className="eyebrow">VOTRE MISSION</p><h2>L'AFFAIRE<br/>DES OUBLIÉS</h2><p>Une disparition. Un testament. Six suspects. Une vérité à découvrir.</p></div><div className="stamp">DOSSIER<br/>OUVERT</div></div>
        <div className="stats"><div><span>ÉTAPE</span><b>{team.step}/7</b></div><div><span>VOTRE SCORE</span><b>{team.score}</b></div><div><span>JOUEURS ÉQUIPE</span><b>{team.players || 1}/5</b></div></div>
        <div className="section-head"><h3>Progression de l'enquête</h3><span>{Math.round(((team.step-1)/7)*100)}%</span></div>
        <div className="progress"><i style={{width:`${((team.step-1)/7)*100}%`}}/></div>
        <button className="primary full" onClick={()=>setScreen("Indices")}>REPRENDRE L'ENQUÊTE <span>→</span></button>
        <div className="safety"><Shield size={17}/><p><b>Restez prudents.</b> Jeu fictif : ne pénétrez jamais dans une propriété privée et respectez les consignes de sécurité.</p></div>
      </section>}

      {screen==="Carte" && <section className="content">
        <div className="section-head"><h2>Carte des équipes</h2><span className="live"><i/> TEMPS RÉEL</span></div>
        <div className="map-placeholder">
          <div className="map-grid"/>
          <div className="map-label">SAINT-LOUP · ZONE DE JEU</div>
          {teams.map((t,i)=><div className={`pin pin${i}`} key={t.id} style={{borderColor:t.color}}><MapPin size={19}/><span>{t.name}</span></div>)}
          <div className="map-disclaimer">Carte schématique — les positions réelles apparaîtront après connexion et consentement GPS.</div>
        </div>
        <div className="gps-row"><div><b>Partager ma position</b><p className="muted">Visible par les autres équipes pendant la partie.</p></div><button className={gps?"secondary":"primary"} onClick={gps?stopGps:enableGps}>{gps?"ARRÊTER":"ACTIVER GPS"}</button></div>
        {position && <p className="tiny">Position reçue : {position.lat.toFixed(5)}, {position.lng.toFixed(5)}</p>}
        <p className="tiny">Le partage est volontaire. Arrête-le à la fin de la partie.</p>
      </section>}

      {screen==="Indices" && <section className="content">
        <div className="section-head"><h2>Carnet d'indices</h2><span>7 PIÈCES</span></div>
        <div className="clue-list">{clues.map((c,i)=><button key={c.n} className={`clue ${activeClue===i?"active":""}`} onClick={()=>setActiveClue(i)}><span className="clue-no">{c.n}</span><span><b>{c.title}</b><small>{i+1<=team.step?"CONSULTABLE":"À DÉBLOQUER"}</small></span><span className="chev">›</span></button>)}</div>
        <article className="clue-detail"><p className="eyebrow">PIÈCE À CONVICTION {clues[activeClue].n}</p><h3>{clues[activeClue].title}</h3><p>{clues[activeClue].text}</p><div className="hint"><Zap size={15}/>{clues[activeClue].hint}</div><label className="field-label">NOTES DE L'ÉQUIPE</label><textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Consignez vos observations ici..."/></article>
        <button className="primary full" onClick={completeStep}>VALIDER L'ÉTAPE (+100 PTS)</button>
      </section>}

      {screen==="Réponses" && <section className="content">
        <div className="section-head"><h2>Votre accusation</h2><span>ÉTAPE FINALE</span></div>
        <p className="muted">Lorsque vous aurez rassemblé assez de preuves, soumettez votre hypothèse.</p>
        <div className="field"><label>QUI EST LE COUPABLE ?</label><select value={answer} onChange={e=>setAnswer(e.target.value)}><option value="">Choisir un suspect</option>{["Antoine Mercier","Claire Beaumont","Julien Caron","Sophie Laurent","Michel Dumas","Thomas Delmas"].map(x=><option key={x}>{x}</option>)}</select></div>
        <button className="primary full" onClick={()=>setNotice(answer?`Accusation enregistrée : ${answer}. (Démo)`:"Choisis un suspect avant de valider.")}>DÉPOSER MON ACCUSATION</button>
        <p className="tiny">La révélation officielle est déclenchée par l'administrateur.</p>
      </section>}

      {screen==="Classement" && <section className="content">
        <div className="section-head"><h2>Classement</h2><span>EN DIRECT</span></div>
        {sortedTeams.map((t,i)=><div className="rank-row" key={t.id}><b className="rank">{String(i+1).padStart(2,"0")}</b><div className="rank-color" style={{background:t.color}}/><div className="rank-name"><b>{t.name}</b><small>Étape {t.step}/7 · {t.players}/5 joueurs</small></div><strong>{t.score} <small>PTS</small></strong></div>)}
      </section>}

      {screen==="Admin" && <section className="content">
        <div className="section-head"><h2>Console administrateur</h2><span><Shield size={14}/> PRIVÉ</span></div>
        <div className="admin-warning">Zone de démonstration. La vraie version devra protéger cet espace par un compte administrateur sécurisé.</div>
        <div className="admin-grid"><button onClick={()=>setNotice("Enquête démarrée (aperçu).")}><Radio/>Démarrer l'enquête</button><button onClick={()=>setNotice("Message global envoyé (aperçu).")}><MessageSquare/>Message global</button><button onClick={()=>setNotice("Indices débloqués (aperçu).")}><BookOpen/>Débloquer un indice</button><button onClick={()=>setNotice("Révélation finale prête (aperçu).")}><Flag/>Révélation finale</button></div>
        <h3>Équipes inscrites</h3>{teams.map(t=><div className="admin-team" key={t.id}><span>{t.name}</span><b>{t.players}/5</b><span>{t.score} pts</span></div>)}
        <button className="secondary full" onClick={()=>{setJoined(false);setAdmin(false);setScreen("Accueil");stopGps();}}>QUITTER LA SESSION</button>
      </section>}

      <footer><span>SAINT-LOUP INVESTIGATION</span><span>UNE FICTION · JOUEZ PRUDEMMENT</span></footer>
    </main>
  );
}
