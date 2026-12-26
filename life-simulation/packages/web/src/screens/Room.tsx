/**
 * T14: a private room's waiting room: the code and a link to share, who is here, your name and
 * career, and (for the host) Start. Empty seats are filled by bots when the life starts.
 */
import { useEffect, useState } from "react";
import { api, type Career } from "../api";
import { careerName } from "../format";
import type { RoomView } from "../useGame";
import { waitText, type LifeOptions } from "./Life";

interface Props {
  room: RoomView;
  myUserId: string | null;
  update: (change: { name?: string; career?: string; dream?: string; flaw?: string; pronouns?: "he" | "she" | "none" }) => Promise<unknown>;
  leave: () => Promise<void>;
  start: () => Promise<{ ok: boolean; error?: string } | undefined>;
  setPace?: (pace: RoomView["pace"]) => Promise<unknown>;
}

/** T16: the host's choice of how long the room waits for someone (× the server's 90 s). */
const PACES: { id: RoomView["pace"]; label: string; seconds: number }[] = [
  { id: "quick", label: "Quick", seconds: 45 },
  { id: "normal", label: "Normal", seconds: 90 },
  { id: "relaxed", label: "Relaxed", seconds: 180 },
];

export function roomLink(code: string): string {
  return `${window.location.origin}/r/${code}`;
}

export function RoomScreen({ room, myUserId, update, leave, start, setPace }: Props) {
  const [careers, setCareers] = useState<Career[]>([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const me = room.members.find((m) => m.userId === myUserId);
  const [name, setName] = useState(me?.name ?? "");
  const isHost = room.hostId === myUserId;
  // T25: in life in chapters everyone also picks a dream and a flaw (the job list is the same careers).
  const [opts, setOpts] = useState<LifeOptions | null>(null);
  useEffect(() => {
    api<Career[]>("/api/careers").then(setCareers, () => setCareers([]));
    api<LifeOptions>("/api/life/options").then(setOpts, () => setOpts(null));
  }, []);
  const chapters = opts !== null && !opts.legacyTown;
  const icon = (list: { id: string; icon: string; label: string }[] | undefined, id?: string) => list?.find((o) => o.id === id);
  const link = roomLink(room.code);
  const nameOk = /^\p{L}[\p{L} '-]{1,15}$/u.test(name.trim());

  return (
    <main className="lobby room">
      <section className="card">
        <span className="muted small">Private room</span>
        <h1 className="room-code" aria-label={`Room code ${room.code.split("").join(" ")}`}>
          {room.code}
        </h1>
        <p className="room-link">
          <input readOnly value={link} aria-label="Room link" onFocus={(e) => e.currentTarget.select()} />
          <button
            className="ghost"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
        </p>
        <p className="muted small">
          {chapters
            ? `Send the link to your friends (up to ${room.maxPlayers}). Each of you lives your own life in the same town, one chapter at a time. Whatever you don't pick is picked at random.`
            : `Send the link to your friends. Empty seats are filled by bots (${room.maxPlayers} people in a life).`}
        </p>
      </section>

      <section className="card">
        <h2>
          Who is here{" "}
          <span className="muted small">
            · {room.members.length} of {room.maxPlayers}
          </span>
        </h2>
        <ul className="lives room-members">
          {room.members.map((m) => (
            <li key={m.userId}>
              <strong>{m.name}</strong>{" "}
              {chapters ? (
                <span className="muted">
                  · {icon(opts?.careers, m.career)?.label ?? careerName(m.career)}
                  {m.dream ? ` · ${icon(opts?.dreams, m.dream)?.icon} ${icon(opts?.dreams, m.dream)?.label}` : " · dream: random"}
                  {m.flaw ? ` · ${icon(opts?.flaws, m.flaw)?.icon} ${icon(opts?.flaws, m.flaw)?.label}` : " · flaw: random"}
                </span>
              ) : (
                <span className="muted">· {careerName(m.career)}</span>
              )}
              {m.isHost && <span className="chip">host</span>}
              {m.userId === myUserId && <span className="chip good">you</span>}
            </li>
          ))}
        </ul>
      </section>

      {me && room.state === "waiting" && (
        <section className="card">
          <h2>You</h2>
          <div className="name-row">
            <label htmlFor="room-name">Your character's name</label>
            <input
              id="room-name"
              value={name}
              maxLength={16}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => nameOk && name.trim() !== me.name && void update({ name: name.trim() })}
            />
          </div>
          {chapters &&
            (["dream", "flaw"] as const).map((k) => (
              <div key={k}>
                <h3>{k === "dream" ? "Your dream" : "Your flaw"}</h3>
                <div className="career-grid" role="radiogroup" aria-label={k === "dream" ? "Dream" : "Flaw"}>
                  {(k === "dream" ? opts!.dreams : opts!.flaws).map((o) => (
                    <button
                      key={o.id}
                      role="radio"
                      aria-checked={me[k] === o.id}
                      className={me[k] === o.id ? "career active" : "career"}
                      onClick={() => void update({ [k]: o.id })}
                    >
                      <strong>
                        {o.icon} {o.label}
                      </strong>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          {chapters && (
            <div>
              <h3>In your friends' lives</h3>
              <p className="muted small">
                You can appear in the others' lives as their friend, crush or rival, and decide things for them. How should their stories call you?
              </p>
              <div className="career-grid" role="radiogroup" aria-label="In your friends' lives">
                {(
                  [
                    ["he", "Call me “he”"],
                    ["she", "Call me “she”"],
                    ["none", "Leave me out"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={(me.pronouns ?? "none") === id}
                    className={(me.pronouns ?? "none") === id ? "career active" : "career"}
                    onClick={() => void update({ pronouns: id })}
                  >
                    <strong>{label}</strong>
                  </button>
                ))}
              </div>
            </div>
          )}
          {chapters && <h3>Your job</h3>}
          <div className="career-grid" role="radiogroup" aria-label="Career">
            {careers.map((c) => (
              <button
                key={c.id}
                role="radio"
                aria-checked={c.id === me.career}
                className={c.id === me.career ? "career active" : "career"}
                onClick={() => void update({ career: c.id })}
              >
                <strong>{c.name}</strong>
              </button>
            ))}
          </div>
        </section>
      )}

      {chapters && (
        <section className="card">
          <h3>Waiting time</h3>
          <p className="muted small">How long everyone waits for someone before the town plays their year.{isHost ? "" : " The host picks it."}</p>
          <div className="career-grid" role="radiogroup" aria-label="Waiting time">
            {PACES.map((p) => (
              <button
                key={p.id}
                role="radio"
                aria-checked={room.pace === p.id}
                className={room.pace === p.id ? "career active" : "career"}
                disabled={!isHost || room.state !== "waiting"}
                onClick={() => void setPace?.(p.id)}
              >
                <strong>{p.label}</strong>
                <span className="small muted">{waitText(room.waits?.[p.id] ?? p.seconds)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="card play-row">
        {room.state === "playing" ? (
          <p>The life is starting…</p>
        ) : isHost ? (
          <button
            className="primary big"
            disabled={!nameOk}
            onClick={async () => {
              if (nameOk && me && name.trim() !== me.name) await update({ name: name.trim() });
              const r = await start();
              setError(r?.ok ? null : "Could not start.");
            }}
          >
            Start the life
          </button>
        ) : (
          <p className="muted">Waiting for {room.members.find((m) => m.isHost)?.name ?? "the host"} to start…</p>
        )}
        <button className="ghost" onClick={() => void leave()}>
          Leave the room
        </button>
        {error && <p className="error">{error}</p>}
      </section>
    </main>
  );
}
