import { useEffect, useRef, useState } from "react";
import { AvatarBadge } from "./avatars";
import type { Player, Room } from "../types";

function PlayerMoneyDisplay({ money }: { money: number }) {
  const [flash, setFlash] = useState<"gain" | "loss" | null>(null);
  const [delta, setDelta] = useState<{ text: string; type: "gain" | "loss"; id: number } | null>(null);
  const prevMoneyRef = useRef(money);

  useEffect(() => {
    const diff = money - prevMoneyRef.current;
    if (diff !== 0) {
      const type = diff > 0 ? "gain" : "loss";
      const text = `${diff > 0 ? "+" : "-"}$${Math.abs(diff).toLocaleString()}`;

      setFlash(type);
      setDelta({ text, type, id: Date.now() });

      prevMoneyRef.current = money;

      const timer = setTimeout(() => {
        setFlash(null);
        setDelta(null);
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, [money]);

  const mainColorClass =
    flash === "gain"
      ? "text-teal font-bold scale-105"
      : flash === "loss"
        ? "text-signal font-bold scale-105"
        : "text-parchment/90 font-medium";

  return (
    <span className="relative inline-block">
      <span className={`transition-all duration-300 font-mono inline-block ${mainColorClass} ${money < 0 ? "text-signal font-bold" : ""}`}>
        ${money.toLocaleString()}
      </span>

      {delta && (
        <span
          key={delta.id}
          className={`absolute left-0 pointer-events-none font-mono font-bold text-xs whitespace-nowrap ${delta.type === "gain" ? "text-teal" : "text-signal"
            }`}
          style={{
            top: "-0.25rem",
            animation: "floatAndFade 1500ms cubic-bezier(0, 0, 0.2, 1) forwards",
          }}
        >
          {delta.text}
        </span>
      )}

      <style>{`
        @keyframes floatAndFade {
          0% {
            transform: translateY(0);
            opacity: 1;
          }
          100% {
            transform: translateY(-1rem);
            opacity: 0;
          }
        }
      `}</style>
    </span>
  );
}

function formatCountdown(deadline: number, now: number): string {
  const remainingSec = Math.max(0, Math.ceil((deadline - now) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function PlayerHud({ room, playerId, currentTurnId }: { room: Room; playerId: string; currentTurnId: string }) {
  const ownedCount = (pid: string) => Object.values(room.ownership).filter((id) => id === pid).length;
  const [now, setNow] = useState(() => Date.now());

  const hasOfflineCountdown = room.players.some(
    (p) => !p.bankrupt && !p.connected && typeof p.disconnectDeadline === "number"
  );

  useEffect(() => {
    if (!hasOfflineCountdown) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasOfflineCountdown]);

  const playerById = new Map(room.players.map((p) => [p.id, p]));
  const orderedPlayers: Player[] =
    room.turnOrder.length > 0
      ? [
        ...room.turnOrder.map((id) => playerById.get(id)).filter((p): p is Player => Boolean(p)),
        ...room.players.filter((p) => !room.turnOrder.includes(p.id)),
      ]
      : room.players;

  return (
    <div className="border border-ink-border bg-ink-raised p-3 shrink-0">
      <p className="text-xs font-semibold text-slate uppercase tracking-wider mb-2">Players</p>
      <div className="flex flex-col gap-1.5">
        {orderedPlayers.map((p) => {
          const prisonVisits = p.prisonCount || 0;
          const isOffline = !p.connected;
          const isDimmed = p.bankrupt || isOffline;

          return (
            <div
              key={p.id}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 border transition-colors ${p.id === currentTurnId ? "border-amber bg-ink-raised-2" : "border-ink-border/50 bg-ink/40"
                } ${isDimmed ? "opacity-45" : ""}`}
            >
              <AvatarBadge id={p.avatar} size={30} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-semibold text-parchment truncate mb-0.5">{p.nickname}</p>
                  {p.id === playerId && <span className="text-[10px] text-slate shrink-0">(you)</span>}
                  {p.id === currentTurnId && !p.bankrupt && <span className="text-[10px] text-amber shrink-0">●</span>}

                  {prisonVisits > 0 && (
                    <div
                      className="flex items-center gap-0.5 ml-auto text-signal bg-signal/10 border border-signal/30 px-1 rounded text-[8px] font-mono shrink-0"
                      title={`Jailed ${prisonVisits} ${prisonVisits === 1 ? "time" : "times"}. Bail cost increases by $50 per sentence (Current: $${prisonVisits * 50})`}
                    >
                      <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" className="w-3 h-3">
                        <circle cx="50" cy="38" r="18" fill="#e5484d" />
                        <path d="M20,88 C20,68 32,60 50,60 C68,60 80,68 80,88 Z" fill="#e5484d" />
                      </svg>
                      <span>{prisonVisits}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate font-mono">
                  {isOffline ? (
                    <span className="text-amber font-sans font-semibold">
                      Offline
                      {!p.bankrupt && typeof p.disconnectDeadline === "number" && (
                        <span className="font-mono ml-1 text-[10px]" title="Auto Bankrupt">
                          ({formatCountdown(p.disconnectDeadline, now)})
                        </span>
                      )}
                    </span>
                  ) : p.bankrupt ? (
                    <span className="text-signal">Bankrupt</span>
                  ) : (
                    <>
                      <PlayerMoneyDisplay money={p.money} />
                      {ownedCount(p.id) > 0 && <span>{ownedCount(p.id)} owned</span>}
                      {p.inJail && <span className="text-signal font-sans font-medium">Holding</span>}
                      {p.onVacation && <span className="text-blue-400 font-sans font-medium">Vacation</span>}
                      {p.freePassCount && p.freePassCount > 0 ? (
                        <span className="text-amber font-sans font-semibold bg-amber/10 border border-amber/30 px-1 rounded" title="Prison escape pass">
                          🎟️ {p.freePassCount > 1 ? `(${p.freePassCount})` : ""}
                        </span>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}