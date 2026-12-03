import { useEffect, useRef, useState } from "react";
import Wordmark from "../components/Wordmark";
import Board from "../game/board/Board";
import { AvatarBadge } from "../game/avatars";
import { BOARD } from "../game/board/data";
import TradePanel from "../game/TradePanel";
import Chat from "../game/Chat";
import PropertiesPanel from "../game/PropertiesPanel";
import PlayerHud from "../game/PlayerHud";
import CenterPanel from "../game/CenterPanel";
import GameOverBanner from "../game/GameOverBanner";
import { useRoom } from "../game/RoomContext";
import { useToast } from "../components/Toast";
import type { Room } from "../types";

const DICE_VOLUME_STORAGE_KEY = "kabzaa_dice_volume";

function readInitialVolume(): number {
  if (typeof window === "undefined") return 0.65;
  const saved = window.localStorage.getItem(DICE_VOLUME_STORAGE_KEY);
  if (saved === null) return 0.65;
  const parsed = Number(saved);
  if (Number.isNaN(parsed)) return 0.65;
  return Math.min(1, Math.max(0, parsed));
}

export default function Game() {
  const {
    room,
    me,
    playerId,
    rollDice,
    payBail,
    usePass,
    endTurn,
    buyProperty,
    passPurchase,
    buildHouse,
    sellHouse,
    mortgageProperty,
    unmortgageProperty,
    forfeitGame,
    voteKick,
    returnToLobby,
    playWager,
    declareBankruptcy,
    skipWager,
  } = useRoom();
  const { push } = useToast();
  const [confirmingForfeit, setConfirmingForfeit] = useState(false);
  const [showVoteKickMenu, setShowVoteKickMenu] = useState(false);
  const [diceVolume, setDiceVolume] = useState<number>(readInitialVolume);
  const lastNonZeroVolumeRef = useRef<number>(diceVolume > 0 ? diceVolume : 0.65);
  const voteKickContainerRef = useRef<HTMLDivElement>(null);

  const [displayedRoom, setDisplayedRoom] = useState<Room | null>(room);
  const [rollKey, setRollKey] = useState(0);

  const prevRollSignatureRef = useRef<string | null>(null);
  const prevTurnPhaseRef = useRef<Room["turnPhase"] | null>(null);
  const isWagerRollRef = useRef(false);
  const pendingRoomRef = useRef<Room | null>(room);
  const animationStateRef = useRef<"idle" | "rolling" | "walking">("idle");

  useEffect(() => {
    if (diceVolume > 0) {
      lastNonZeroVolumeRef.current = diceVolume;
    }
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DICE_VOLUME_STORAGE_KEY, String(diceVolume));
    }
  }, [diceVolume]);

  useEffect(() => {
    if (!showVoteKickMenu) return;

    function handleOutsideClick(e: MouseEvent) {
      if (voteKickContainerRef.current && !voteKickContainerRef.current.contains(e.target as Node)) {
        setShowVoteKickMenu(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [showVoteKickMenu]);

  useEffect(() => {
    if (!room) return;
    const previousPhase = prevTurnPhaseRef.current;
    pendingRoomRef.current = room;

    const currentRollSignature = room.lastRoll
      ? `${room.lastRoll.die1}-${room.lastRoll.die2}-${room.currentTurnIndex}`
      : null;

    const isNewRoll =
      Boolean(room.lastRoll) &&
      currentRollSignature !== prevRollSignatureRef.current;

    if (isNewRoll) {
      isWagerRollRef.current = previousPhase === "awaiting-wager";
      prevRollSignatureRef.current = currentRollSignature;
      animationStateRef.current = "rolling";
      setRollKey((k) => k + 1);

      // Ultimate safety fallback: force full sync after 4 seconds if anything hangs
      const safetyTimer = setTimeout(() => {
        if (animationStateRef.current !== "idle") {
          isWagerRollRef.current = false;
          animationStateRef.current = "idle";
          if (pendingRoomRef.current) {
            setDisplayedRoom(pendingRoomRef.current);
          }
        }
      }, 4000);

      prevTurnPhaseRef.current = room.turnPhase;
      return () => clearTimeout(safetyTimer);
    } else if (animationStateRef.current === "idle") {
      setDisplayedRoom(room);
    }

    prevTurnPhaseRef.current = room.turnPhase;
  }, [room]);

  const handleRollComplete = () => {
    if (!pendingRoomRef.current) return;
    const targetRoom = pendingRoomRef.current;
    const wasWagerRoll = isWagerRollRef.current;
    isWagerRollRef.current = false;

    if (wasWagerRoll) {
      animationStateRef.current = "idle";
      setDisplayedRoom(targetRoom);
      return;
    }

    const turnPlayerId = targetRoom.turnOrder[targetRoom.currentTurnIndex];

    const oldPlayer = displayedRoom?.players.find((p) => p.id === turnPlayerId);
    const newPlayer = targetRoom.players.find((p) => p.id === turnPlayerId);

    if (!oldPlayer || !newPlayer) {
      animationStateRef.current = "idle";
      setDisplayedRoom(targetRoom);
      return;
    }

    const waypoint = targetRoom.animationWaypoint;
    const totalTiles = BOARD.length;

    // --- TWO-STAGE ANIMATION FOR TWIST WAYPOINTS ---
    if (waypoint !== undefined && waypoint !== oldPlayer.position) {
      animationStateRef.current = "walking";
      let currentPos = oldPlayer.position;
      const stepsToWaypoint = (waypoint - currentPos + totalTiles) % totalTiles;
      const stage1IntervalMs = Math.max(20, Math.floor(300 / (stepsToWaypoint || 1)));

      const runStage2 = () => {
        let pos = waypoint;
        const diff = (newPlayer.position - waypoint + totalTiles) % totalTiles;
        const isBackward = diff > 20;
        const stepsToTarget = isBackward ? (waypoint - newPlayer.position + totalTiles) % totalTiles : diff;

        const effectiveSteps = (waypoint === newPlayer.position) ? 0 : stepsToTarget;
        const stage2IntervalMs = Math.max(20, Math.floor(300 / (effectiveSteps || 1)));

        if (effectiveSteps === 0) {
          // If start and final destination are both the Twist tile itself
          animationStateRef.current = "idle";
          if (pendingRoomRef.current) setDisplayedRoom(pendingRoomRef.current);
          return;
        }

        const step2Interval = setInterval(() => {
          if (pos === newPlayer.position || animationStateRef.current !== "walking") {
            clearInterval(step2Interval);
            animationStateRef.current = "idle";
            if (pendingRoomRef.current) {
              setDisplayedRoom(pendingRoomRef.current);
            }
            return;
          }

          if (isBackward) {
            pos = (pos - 1 + totalTiles) % totalTiles;
          } else {
            pos = (pos + 1) % totalTiles;
          }

          setDisplayedRoom((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              players: prev.players.map((p) =>
                p.id === turnPlayerId ? { ...p, position: pos } : p
              ),
            };
          });
        }, stage2IntervalMs);
      };

      const step1Interval = setInterval(() => {
        if (currentPos === waypoint || animationStateRef.current !== "walking") {
          clearInterval(step1Interval);
          if (currentPos === waypoint) {
            setTimeout(runStage2, 50); // Pause
          } else {
            animationStateRef.current = "idle";
            if (pendingRoomRef.current) {
              setDisplayedRoom(pendingRoomRef.current);
            }
          }
          return;
        }

        currentPos = (currentPos + 1) % totalTiles;

        setDisplayedRoom((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            players: prev.players.map((p) =>
              p.id === turnPlayerId ? { ...p, position: currentPos } : p
            ),
          };
        });
      }, stage1IntervalMs);

      return;
    }

    // --- STANDARD SINGLE-STAGE WALK (Skipped if start === end AND no waypoint) ---
    if (oldPlayer.position === newPlayer.position) {
      animationStateRef.current = "idle";
      setDisplayedRoom(targetRoom);
      return;
    }

    animationStateRef.current = "walking";
    let currentPos = oldPlayer.position;
    const targetPos = newPlayer.position;

    const stepsToTake = (targetPos - currentPos + totalTiles) % totalTiles;
    const totalWalkTimeMs = 500;
    const stepIntervalMs = Math.max(20, Math.floor(totalWalkTimeMs / (stepsToTake || 1)));

    const stepInterval = setInterval(() => {
      if (currentPos === targetPos || animationStateRef.current !== "walking") {
        clearInterval(stepInterval);
        animationStateRef.current = "idle";
        if (pendingRoomRef.current) {
          setDisplayedRoom(pendingRoomRef.current);
        }
        return;
      }

      currentPos = (currentPos + 1) % totalTiles;

      setDisplayedRoom((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === turnPlayerId ? { ...p, position: currentPos } : p
          ),
        };
      });
    }, stepIntervalMs);
  };

  if (!room || !me || !playerId) return null;

  const currentDisplayedRoom = displayedRoom ?? room;
  const displayedMe = currentDisplayedRoom.players.find((p) => p.id === me.id) ?? me;
  const currentTurnId = currentDisplayedRoom.turnOrder[currentDisplayedRoom.currentTurnIndex];
  const currentPlayer = currentDisplayedRoom.players.find((p) => p.id === currentTurnId) ?? null;
  const isMyTurn = currentTurnId === playerId;
  const gameOver = currentDisplayedRoom.status === "finished";

  const activeOnlinePlayersCount = currentDisplayedRoom.players.filter(
    (p) => p.connected && !p.bankrupt
  ).length;
  const kickableTargets = currentDisplayedRoom.players.filter(
    (p) => p.id !== playerId && !p.bankrupt && p.connected
  );
  const canVoteKick =
    currentDisplayedRoom.status === "in_progress" &&
    displayedMe.connected &&
    !displayedMe.bankrupt &&
    activeOnlinePlayersCount >= 3 &&
    kickableTargets.length > 0;

  function getVotesForTarget(targetId: string): number {
    const roomWithMap = currentDisplayedRoom as Room & {
      voteKicks?: Record<string, { voterIds?: string[] }>;
    };
    const fromMap = roomWithMap.voteKicks?.[targetId]?.voterIds?.length;
    if (typeof fromMap === "number") return fromMap;
    if (currentDisplayedRoom.voteKick?.targetId === targetId) {
      return currentDisplayedRoom.voteKick.voterIds.length;
    }
    return 0;
  }

  function hasAlreadyVotedForTarget(targetId: string): boolean {
    if (!playerId) return false;
    const roomWithMap = currentDisplayedRoom as Room & {
      voteKicks?: Record<string, { voterIds?: string[] }>;
    };
    const mapVoters = roomWithMap.voteKicks?.[targetId]?.voterIds;
    if (Array.isArray(mapVoters)) return mapVoters.includes(playerId);
    return (
      currentDisplayedRoom.voteKick?.targetId === targetId &&
      currentDisplayedRoom.voteKick.voterIds.includes(playerId)
    );
  }

  function toggleMute() {
    if (diceVolume > 0) {
      setDiceVolume(0);
    } else {
      setDiceVolume(lastNonZeroVolumeRef.current || 0.65);
    }
  }

  return (
    <div className="h-dvh w-screen overflow-hidden p-3 bg-ink text-parchment font-sans">
      {gameOver && <GameOverBanner onReturnToLobby={returnToLobby} room={currentDisplayedRoom} />}

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_320px] xl:grid-cols-[300px_1fr_340px] h-full w-full gap-3 md:gap-4 min-h-0 overflow-hidden">
        {/* COLUMN 1 (LEFT): Brand + Volume + Player HUD + Chat */}
        <aside className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
          <div className="border border-ink-border bg-ink-raised p-3 shrink-0 flex items-center justify-between gap-2">
            <Wordmark size="sm" />
            <div className="flex items-center gap-1.5 shrink-0" title={`Volume: ${Math.round(diceVolume * 100)}%`}>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={diceVolume === 0 ? "Unmute dice sound" : "Mute dice sound"}
                className="text-slate hover:text-amber transition-colors cursor-pointer p-0.5 rounded"
              >
                {diceVolume === 0 ? (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(diceVolume * 100)}
                onChange={(e) => setDiceVolume(Number(e.target.value) / 100)}
                aria-label="Dice roll volume"
                className="w-16 h-1.5 appearance-none bg-ink-border rounded-full cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber [&::-webkit-slider-thumb]:border-0 [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:h-2.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-amber [&::-moz-range-thumb]:border-0"
              />
              <span className="text-[10px] font-mono text-slate w-7 text-right tabular-nums">
                {Math.round(diceVolume * 100)}%
              </span>
            </div>
          </div>
          <PlayerHud room={currentDisplayedRoom} playerId={playerId} currentTurnId={currentTurnId} />
          <div className="flex-1 min-h-0 flex flex-col">
            <Chat messages={currentDisplayedRoom.chatMessages} myPlayerId={displayedMe.id} />
          </div>
        </aside>

        {/* COLUMN 2 (MIDDLE): Full Board with Center Panel & Log */}
        <main className="h-full min-h-0 min-w-0 flex items-center justify-center relative overflow-hidden">
          <Board
            players={currentDisplayedRoom.players.filter((p) => !p.bankrupt)}
            ownership={currentDisplayedRoom.ownership}
            houses={currentDisplayedRoom.houses}
            mortgaged={currentDisplayedRoom.mortgaged}
            bountyPool={currentDisplayedRoom.bountyPool ?? 100}
          >
            <CenterPanel
              room={currentDisplayedRoom}
              latestLastRoll={room.lastRoll}
              rollKey={rollKey}
              diceVolume={diceVolume}
              currentPlayer={currentPlayer}
              isMyTurn={isMyTurn && !gameOver}
              me={displayedMe}
              onRoll={rollDice}
              onPayBail={payBail}
              onUsePass={usePass}
              onEndTurn={endTurn}
              onBuy={buyProperty}
              onPass={passPurchase}
              onPlayWager={playWager}
              onSkipWager={skipWager}
              onDeclareBankruptcy={declareBankruptcy}
              onRollComplete={handleRollComplete}
            />
          </Board>
        </main>

        {/* COLUMN 3 (RIGHT): Vote Kick / Forfeit, Trades (40%), Properties (60%) */}
        <aside className="h-full min-h-0 flex flex-col gap-3 pr-1 overflow-hidden">
          <div
            ref={voteKickContainerRef}
            className="relative border border-ink-border bg-ink-raised p-3 shrink-0 flex items-center justify-between gap-2 min-h-12.5"
          >
            <div className="relative z-20 flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (displayedMe.bankrupt) {
                    push("Eliminated players cannot vote.", "error");
                    return;
                  }
                  if (activeOnlinePlayersCount < 3) {
                    push("Requires at least 3 active players.", "error");
                    return;
                  }
                  if (kickableTargets.length === 0) {
                    push("No eligible players to vote kick.", "error");
                    return;
                  }
                  setShowVoteKickMenu((prev) => !prev);
                }}
                className={`text-xs font-semibold px-2.5 py-1 rounded border border-amber/40 text-amber transition-colors cursor-pointer shrink-0 truncate max-w-44 ${!canVoteKick ? "opacity-40" : "hover:bg-amber/10"
                  }`}
              >
                Vote Kick
              </button>

              <div
                className={`flex items-center gap-1 bg-ink-raised transition-all duration-200 origin-left ${showVoteKickMenu && canVoteKick
                  ? "opacity-100 translate-x-0 scale-100 pointer-events-auto"
                  : "opacity-0 -translate-x-2 scale-95 pointer-events-none"
                  }`}
              >
                {kickableTargets.map((target) => {
                  const voteCount = getVotesForTarget(target.id);
                  const alreadyVoted = hasAlreadyVotedForTarget(target.id);

                  return (
                    <button
                      key={target.id}
                      type="button"
                      disabled={alreadyVoted}
                      title={`${target.nickname}${voteCount > 0 ? ` (${voteCount} vote${voteCount > 1 ? "s" : ""})` : ""}`}
                      onClick={() => {
                        voteKick(target.id);
                        setShowVoteKickMenu(false);
                      }}
                      className={`relative w-5.5 h-5.5 rounded-full overflow-hidden transition-transform cursor-pointer shrink-0 ${alreadyVoted
                        ? "opacity-45 cursor-not-allowed"
                        : "hover:scale-110"
                        }`}
                    >
                      <AvatarBadge id={target.avatar} size={22} />
                      {voteCount > 0 && (
                        <span className="absolute inset-0 bg-gray-500/40 flex items-center justify-center text-[10px] font-mono font-bold text-white leading-none select-none">
                          {voteCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {!displayedMe.bankrupt && !gameOver && (
              <div className="relative z-10 shrink-0">
                {confirmingForfeit ? (
                  <div className="flex items-center gap-2 text-xs bg-ink/60 border border-signal/40 px-2 py-0.5 rounded">
                    <button onClick={forfeitGame} className="cursor-pointer text-signal font-semibold hover:underline">
                      Yes
                    </button>
                    <button onClick={() => setConfirmingForfeit(false)} className="cursor-pointer text-slate hover:text-parchment">
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmingForfeit(true)}
                    className="flex items-center text-xs bg-ink/60 border border-signal/40 px-2 py-0.5 rounded cursor-pointer text-signal hover:text-white transition-colors"
                  >
                    Forfeit
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="h-[40%] min-h-0 flex flex-col overflow-hidden">
            <TradePanel room={currentDisplayedRoom} me={displayedMe} />
          </div>
          <div className="h-[60%] min-h-0 flex flex-col overflow-hidden">
            <PropertiesPanel
              room={currentDisplayedRoom}
              me={displayedMe}
              onBuild={buildHouse}
              onSell={sellHouse}
              onMortgage={mortgageProperty}
              onUnmortgage={unmortgageProperty}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}