import { useEffect, useState } from "react";
import Wordmark from "../components/Wordmark";
import Dice from "../components/Dice";
import { tileAt } from "./board/data";
import type { Player, Room } from "../types";

function TurnCountdown({ deadline }: { deadline: number }) {
  const [secondsLeft, setSecondsLeft] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));

  useEffect(() => {
    const id = window.setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [deadline]);

  const low = secondsLeft <= 10;
  return (
    <p className={`text-[11px] font-mono mt-0.5 tabular-nums ${low ? "text-signal font-bold animate-pulse" : "text-slate"}`}>
      {secondsLeft}s left
    </p>
  );
}

function renderStyledLogMessage(message: string) {
  const parts = message.split(/(\bkick\b|\bmortgaged\b|\bTwist\b|\bTWIST\b|\bTreasure\b|\bTREASURE\b|\bHigh Stakes\b|\bPrison\b|\bVacation\b|\bdoubles\b|\bbankrupt\b|\bWAGER WIN\b|\bWAGER LOSS\b|\bIncome Tax\b|\bLuxury Toll\b)/g);

  return parts.map((part, index) => {
    switch (part) {
      case "Twist":
      case "TWIST":
        return <span key={index} className="text-purple-500 font-semibold">{part}</span>;
      case "Treasure":
      case "TREASURE":
        return <span key={index} className="text-amber font-semibold">{part}</span>;
      case "WAGER WIN":
        return <span key={index} className="text-green-500 font-semibold">{part}</span>;
      case "WAGER LOSS":
      case "Income Tax":
      case "Luxury Toll":
      case "kick":
        return <span key={index} className="text-red-600 font-semibold">{part}</span>;
      case "High Stakes":
        return <span key={index} className="text-purple-300 font-semibold">{part}</span>;
      case "Prison":
        return <span key={index} className="text-signal font-semibold">{part}</span>;
      case "Vacation":
        return <span key={index} className="text-blue-400 font-semibold">{part}</span>;
      case "doubles":
        return <span key={index} className="text-teal font-semibold">{part}</span>;
      case "bankrupt":
        return <span key={index} className="text-signal font-bold">{part}</span>;
      case "mortgaged":
        return <span key={index} className="text-white font-bold">{part}</span>;
      default:
        return part;
    }
  });
}

function CenterEventLog({ log }: { log: Room["log"] }) {
  const reversedLog = [...log].reverse();

  return (
    <div className="w-full p-2.5 h-58 shrink-0 relative overflow-hidden">
      <div
        className="h-full overflow-y-auto text-center flex flex-col gap-1.5 scrollbar-none [&::-webkit-scrollbar]:hidden mask-[linear-gradient(to_bottom,black_60%,transparent_100%)]"
      >
        {reversedLog.map((entry) => (
          <p key={entry.id} className="text-[10px] text-slate leading-tight shrink-0">
            {renderStyledLogMessage(entry.message)}
          </p>
        ))}
      </div>
    </div>
  );
}

export default function CenterPanel({
  room,
  latestLastRoll,
  rollKey,
  diceVolume,
  currentPlayer,
  isMyTurn,
  me,
  onRoll,
  onPayBail,
  onUsePass,
  onEndTurn,
  onBuy,
  onPass,
  onPlayWager,
  onSkipWager,
  onDeclareBankruptcy,
  onRollComplete,
}: {
  room: Room;
  latestLastRoll: Room["lastRoll"];
  rollKey: number;
  diceVolume: number;
  currentPlayer: Player | null;
  isMyTurn: boolean;
  me: Player;
  onRoll: () => void;
  onPayBail: () => void;
  onUsePass: () => void;
  onEndTurn: () => void;
  onBuy: () => void;
  onPass: () => void;
  onPlayWager: (amount: number) => void;
  onSkipWager: () => void;
  onDeclareBankruptcy: () => void;
  onRollComplete: () => void;
}) {
  const bonusRoll = room.turnPhase === "rolling" && room.lastRoll?.isDoubles;
  const tile = tileAt(me.position);
  const isInDebt = me.money < 0;

  if (room.status === "finished") {
    return (
      <div className="flex flex-col items-center gap-2 text-center max-w-65">
        <Wordmark size="sm" />
        <p className="text-xs text-slate">Thanks for playing.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-70 p-2 min-h-0 overflow-hidden">
      {/* 1. Now Playing / Turn Info */}
      <div className="text-center shrink-0 my-1">
        <p className="text-[10px] text-slate uppercase tracking-wider font-semibold">
          {isMyTurn ? "Your turn" : "Now playing"}
        </p>
        <p className="font-display text-lg text-parchment leading-tight mt-0.5">
          {isMyTurn ? "You" : currentPlayer?.nickname ?? "…"}
        </p>
        {room.settings.turnTimerEnabled && room.turnDeadline && <TurnCountdown deadline={room.turnDeadline} />}
      </div>

      {/* 2. Dice */}
      <div className="shrink-0">
        <Dice
          die1={latestLastRoll?.die1 ?? null}
          die2={latestLastRoll?.die2 ?? null}
          rollKey={rollKey}
          volume={diceVolume}
          onRollComplete={onRollComplete}
        />
      </div>

      {/* 3. Turn Action Controls */}
      <div className="w-full shrink-0 h-22 my-2 flex flex-col justify-center">
        {me.bankrupt ? (
          <p className="text-xs text-slate text-center">You're out — spectating.</p>
        ) : isMyTurn ? (
          <div className="flex flex-col gap-1.5 w-full">
            {/* --- DEBT WARNING & BANKRUPTCY PANEL --- */}
            {isInDebt && (
              <div className="border border-signal bg-signal/10 mt-2 p-1 flex flex-col gap-1.5 rounded animate-pulse">
                <p className="text-[11px] font-bold text-signal text-center uppercase tracking-wider">
                  ⚠️ Negative Balance (${me.money.toLocaleString()})
                </p>
                <p className="text-[10px] text-parchment text-center leading-tight">
                  Sell houses or mortgage properties on the right to clear your debt. You cannot end your turn until your balance is $0 or more.
                </p>
                <button
                  onClick={onDeclareBankruptcy}
                  className="w-full border border-signal/60 text-signal hover:bg-signal hover:text-ink py-1 text-[10px] font-semibold transition-colors cursor-pointer rounded"
                >
                  Declare Bankruptcy
                </button>
              </div>
            )}

            {room.turnPhase === "awaiting-purchase" && !isInDebt && (
              <div className="border border-amber bg-ink-raised-2 p-1.5 flex flex-col gap-1.5">
                <div className="text-center">
                  <p className="text-xs text-parchment font-semibold truncate">{tileAt(me.position).name}</p>
                  <p className="text-[11px] text-amber font-mono">Buy for ${tileAt(me.position).price}?</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={onPass}
                    className="flex-1 border border-ink-border py-1 text-xs text-parchment hover:border-signal transition-colors cursor-pointer"
                  >
                    Pass
                  </button>
                  <button
                    onClick={onBuy}
                    disabled={me.money < (tile.price ?? 0)}
                    className="flex-1 cursor-pointer bg-amber text-ink font-semibold py-1 text-xs disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
                  >
                    Buy
                  </button>
                </div>
              </div>
            )}

            {/* Jail Bail Controls */}
            {(() => {
              const bailCost = (me.prisonCount || 1) * 50;
              return (
                <>
                  {me.inJail && room.turnPhase === "rolling" && !isInDebt && (
                    <p className="text-[10px] text-slate leading-tight text-center mb-1">
                      In Holding ({me.jailTurns}/3). Roll doubles{me.freePassCount > 0 ? ", use pass," : ""} or pay ${bailCost}.
                    </p>
                  )}

                  {room.turnPhase === "rolling" && me.inJail && !isInDebt && (
                    <div className="flex gap-2 w-full">
                      <button
                        onClick={onPayBail}
                        disabled={me.money < bailCost}
                        className="flex-1 border border-ink-border py-1 text-xs text-parchment hover:border-amber disabled:opacity-40 cursor-pointer transition-colors"
                      >
                        Pay ${bailCost} &amp; roll
                      </button>

                      {me.freePassCount > 0 && (
                        <button
                          onClick={onUsePass}
                          className="flex-1 border border-amber/40 bg-amber/10 py-1 text-xs text-amber hover:border-amber transition-colors font-medium cursor-pointer"
                        >
                          🎟️ Use Pass ({me.freePassCount})
                        </button>
                      )}
                    </div>
                  )}
                </>
              );
            })()}

            {room.turnPhase === "rolling" && !isInDebt && (
              <button
                onClick={onRoll}
                className="cursor-pointer bg-amber text-ink font-bold py-2 text-xs uppercase tracking-wider hover:opacity-90 transition-opacity shadow-md"
              >
                {bonusRoll ? "Roll doubles!" : me.inJail ? "Try doubles" : "Roll dice"}
              </button>
            )}

            {room.turnPhase === "awaiting-wager" && !isInDebt && (
              <div className="border border-amber bg-ink-raised-2 p-2 flex flex-col gap-2 rounded">
                <div className="text-center">
                  <p className="text-xs font-bold text-amber uppercase tracking-wider">High Stakes Wager</p>
                  <p className="text-[11px] text-parchment leading-tight mt-0.5">
                    Roll 2 dice: <span className="text-signal font-mono">1–7 Lose</span> | <span className="text-teal font-mono">8–12 Win Double</span>
                  </p>
                </div>
                <div className="flex gap-1.5 justify-center">
                  <button
                    onClick={() => onSkipWager()}
                    className="px-2 py-1 text-xs border border-ink-border text-slate hover:text-parchment transition-colors cursor-pointer"
                  >
                    Skip
                  </button>
                  <button
                    onClick={() => onPlayWager(50)}
                    disabled={me.money < 50}
                    className="flex-1 bg-amber/20 border border-amber text-amber font-mono font-bold text-xs py-1 hover:bg-amber hover:text-ink transition-all disabled:opacity-30 cursor-pointer"
                  >
                    Bet $50
                  </button>
                  <button
                    onClick={() => onPlayWager(100)}
                    disabled={me.money < 100}
                    className="flex-1 bg-amber text-ink font-mono font-bold text-xs py-1 hover:opacity-90 transition-opacity disabled:opacity-30 cursor-pointer"
                  >
                    Bet $100
                  </button>
                </div>
              </div>
            )}

            {/* --- END TURN --- */}
            {room.turnPhase === "rolled" && (
              !isInDebt ?
                <button
                  onClick={onEndTurn}
                  className="cursor-pointer bg-teal text-ink font-bold py-2 text-xs uppercase tracking-wider hover:opacity-90 transition-opacity shadow-md"
                >
                  End turn
                </button>
                : null
            )}
          </div>
        ) : (
          <p className="text-xs text-slate text-center">Waiting for {currentPlayer?.nickname ?? "player"}…</p>
        )}
      </div>

      {/* 4. Game Log */}
      <CenterEventLog log={room.log} />
    </div>
  );
}