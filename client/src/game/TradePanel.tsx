import { useState, useRef, useEffect } from "react";
import { AvatarBadge } from "./avatars";
import { BOARD } from "./board/data";
import { useRoom } from "./RoomContext";
import type { Player, Room, TradeOffer } from "../types";

const QUICK_MONEY_AMOUNTS = [25, 50, 100, 250, 500] as const;

function tradeableTiles(room: Room, ownerId: string) {
  // Find all property groups that have at least one house built on any of their tiles
  const groupsWithHouses = new Set<string>();
  BOARD.forEach((t) => {
    if (t.group && (room.houses[t.index] ?? 0) > 0) {
      groupsWithHouses.add(t.group);
    }
  });

  return BOARD.filter((t) => {
    if (room.ownership[t.index] !== ownerId) return false;
    if ((room.houses[t.index] ?? 0) > 0) return false;
    if (t.group && groupsWithHouses.has(t.group)) return false;
    return true;
  }).reverse();
}

function getTileFlag(tileName: string): string | undefined {
  if (tileName === "Kathmandu" || tileName === "Pokhara") return "/flags/nepal.png";
  if (tileName === "Moscow" || tileName === "Petersburg" || tileName === "Kazan") return "/flags/russia.png";
  if (tileName === "Madrid" || tileName === "Barcelona" || tileName === "Valencia") return "/flags/spain.png";
  if (tileName === "Munich" || tileName === "Frankfurt" || tileName === "Berlin") return "/flags/germany.png";
  if (tileName === "Tokyo" || tileName === "Yokohama" || tileName === "Osaka") return "/flags/japan.png";
  if (tileName === "London" || tileName === "Manchester" || tileName === "Birmingham") return "/flags/uk.png";
  if (tileName === "Dubai" || tileName === "Abu Dhabi" || tileName === "Sharjah") return "/flags/uae.png";
  if (tileName === "New York" || tileName === "Los Angeles") return "/flags/usa.png";
  return undefined;
}

function ColoredSideSummary({
  side,
  mortgaged,
  colorClass,
}: {
  side: { money: number; tiles: number[] };
  mortgaged: Record<number, boolean>;
  colorClass?: string;
}) {
  const parts: React.ReactNode[] = [];

  if (side.money > 0) {
    parts.push(<span key="money">${side.money.toLocaleString()}</span>);
  }

  side.tiles.forEach((tileIdx) => {
    const tile = BOARD[tileIdx];
    if (!tile) return;
    const isMortgaged = Boolean(mortgaged[tileIdx]);
    parts.push(
      <span key={tileIdx} className="inline-flex items-center gap-1">
        <span>{tile.name}</span>
        {isMortgaged && (
          <span
            className="text-[9px] font-mono uppercase px-1 py-0.2 rounded bg-amber/20 text-amber border border-amber/40"
          >
            Mortgaged
          </span>
        )}
      </span>
    );
  });

  if (parts.length === 0) return <span className="text-slate italic">Nothing</span>;

  return (
    <span className={`${colorClass ?? "text-parchment font-medium"} inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5`}>
      {parts.map((part, idx) => (
        <span key={idx} className="inline-flex items-center">
          {part}
          {idx < parts.length - 1 && <span>,</span>}
        </span>
      ))}
    </span>
  );
}

function TradeCard({
  trade,
  players,
  mortgaged,
  currentUserId,
  onAccept,
  onDecline,
  onCounter,
  onCancel,
}: {
  trade: TradeOffer;
  players: Player[];
  mortgaged: Record<number, boolean>;
  currentUserId: string;
  onAccept?: () => void;
  onDecline?: () => void;
  onCounter?: () => void;
  onCancel?: () => void;
}) {
  const from = players.find((p) => p.id === trade.fromId);
  const to = players.find((p) => p.id === trade.toId);

  const isIncoming = trade.toId === currentUserId;
  const isOutgoing = trade.fromId === currentUserId;

  let offerColor = "text-parchment font-medium";
  let requestColor = "text-parchment font-medium";

  if (isOutgoing) {
    offerColor = "text-signal font-medium";
    requestColor = "text-teal font-medium";
  } else if (isIncoming) {
    offerColor = "text-teal font-medium";
    requestColor = "text-signal font-medium";
  }

  return (
    <div className={`border px-3 py-2.5 flex flex-col gap-2 transition-all ${isIncoming ? "border-teal/40 bg-teal/5" : isOutgoing ? "border-ink-border bg-ink/40" : "border-ink-border/50 bg-ink/20 opacity-90"
      }`}>
      <div className="flex items-center justify-between">
        <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${isIncoming ? "bg-teal/20 text-teal" : isOutgoing ? "bg-slate/20 text-slate" : "bg-amber/20 text-amber"
          }`}>
          {isIncoming
            ? `Incoming from ${from?.nickname ?? "Someone"}`
            : isOutgoing
              ? `Outgoing to ${to?.nickname ?? "Someone"}`
              : `${from?.nickname ?? "Someone"} ➔ ${to?.nickname ?? "Someone"}`}
        </span>
      </div>

      <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-xs">
        <span className="text-slate font-mono">Offered:</span>
        <ColoredSideSummary side={trade.offer} mortgaged={mortgaged} colorClass={offerColor} />

        <span className="text-slate font-mono">For:</span>
        <ColoredSideSummary side={trade.request} mortgaged={mortgaged} colorClass={requestColor} />
      </div>

      {(isIncoming || isOutgoing) && (
        <div className="flex gap-2 mt-1 pt-1 border-t border-ink-border/40">
          {isIncoming ? (
            <>
              <button
                onClick={onDecline}
                className="flex-1 border border-ink-border py-1 text-xs text-slate hover:border-signal hover:text-signal transition-colors cursor-pointer"
              >
                Decline
              </button>
              <button
                onClick={onCounter}
                className="flex-1 border border-amber text-amber py-1 text-xs font-semibold hover:bg-amber/10 transition-colors cursor-pointer"
              >
                Counter
              </button>
              <button
                onClick={onAccept}
                className="flex-1 bg-teal text-ink py-1 text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
              >
                Accept
              </button>
            </>
          ) : (
            <button
              onClick={onCancel}
              className="w-full border border-ink-border py-1 text-xs text-slate hover:border-signal hover:text-signal transition-colors cursor-pointer"
            >
              Cancel offer
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function MoneyControls({
  amount,
  maxBalance,
  accent,
  onChange,
  onSubmit,
}: {
  amount: number;
  maxBalance: number;
  accent: "signal" | "teal";
  onChange: (next: number) => void;
  onSubmit?: () => void;
}) {
  const safeMax = Math.max(0, maxBalance);
  const remainingAvailable = Math.max(0, safeMax - amount);

  const textClass = accent === "signal" ? "text-signal" : "text-teal";
  const chipClass =
    accent === "signal"
      ? "border-signal/35 text-signal hover:bg-signal/15"
      : "border-teal/35 text-teal hover:bg-teal/15";

  function addMoney(delta: number) {
    if (delta > remainingAvailable) return;
    onChange(Math.min(safeMax, Math.max(0, amount + delta)));
  }

  return (
    <div className="flex flex-col gap-1.5 border-b border-ink-border/50 pb-2">
      <div className="flex items-center gap-1.5 h-6">
        <span className={`text-sm font-mono font-bold leading-none ${textClass}`}>$</span>
        <input
          type="text"
          inputMode="numeric"
          value={amount === 0 ? "" : amount}
          onChange={(e) => {
            const cleaned = e.target.value.replace(/[^0-9]/g, "");
            const val = cleaned === "" ? 0 : Math.min(safeMax, Number(cleaned));
            onChange(val);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onSubmit?.();
            }
          }}
          className={`w-full bg-transparent text-sm font-mono leading-none outline-none placeholder:text-slate/40 ${textClass}`}
          placeholder="0"
        />
        <button
          type="button"
          disabled={amount === 0}
          onClick={() => onChange(0)}
          className={`text-[10px] font-mono uppercase px-1.5 py-0.5 border border-ink-border text-slate hover:text-parchment hover:border-slate transition-all cursor-pointer shrink-0 ${
            amount === 0 ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          Clear
        </button>
      </div>

      <div className="flex flex-wrap gap-1">
        {QUICK_MONEY_AMOUNTS.map((preset) => {
          const tooBig = preset > remainingAvailable;
          return (
            <button
              key={preset}
              type="button"
              disabled={tooBig}
              onClick={() => addMoney(preset)}
              className={`flex-1 text-[10px] font-bold px-1.5 py-0.5 border rounded-xs transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${chipClass}`}
            >
              +${preset}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TradeComposer({
  room,
  me,
  players,
  initialData,
  onClose,
}: {
  room: Room;
  me: Player;
  players: Player[];
  initialData?: { tradeId?: string; counterpartId: string; offerMoney: number; offerTiles: number[]; requestMoney: number; requestTiles: number[] };
  onClose: () => void;
}) {
  const { proposeTrade, respondToTrade } = useRoom();
  const others = players.filter((p) => p.id !== me.id && !p.bankrupt);

  const [counterpartId, setCounterpartId] = useState<string | null>(initialData?.counterpartId ?? others[0]?.id ?? null);
  const [offerMoney, setOfferMoney] = useState<number>(initialData?.offerMoney ?? 0);
  const [requestMoney, setRequestMoney] = useState<number>(initialData?.requestMoney ?? 0);
  const [offerTiles, setOfferTiles] = useState<number[]>(initialData?.offerTiles ?? []);
  const [requestTiles, setRequestTiles] = useState<number[]>(initialData?.requestTiles ?? []);
  const [sending, setSending] = useState(false);

  const giveScrollRef = useRef<HTMLDivElement>(null);
  const getScrollRef = useRef<HTMLDivElement>(null);

  const [showGiveArrow, setShowGiveArrow] = useState(false);
  const [showGetArrow, setShowGetArrow] = useState(false);

  const counterpart = others.find((p) => p.id === counterpartId) ?? null;
  const myTiles = tradeableTiles(room, me.id);
  const theirTiles = counterpart ? tradeableTiles(room, counterpart.id) : [];

  useEffect(() => {
    if (counterpartId && !others.some((p) => p.id === counterpartId)) {
      const nextId = others[0]?.id ?? null;
      setCounterpartId(nextId);
      setRequestTiles([]);
      setRequestMoney(0);
    }
  }, [others, counterpartId]);

  function checkScroll(el: HTMLDivElement | null, setArrow: (v: boolean) => void) {
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    setArrow(scrollHeight > clientHeight && scrollTop + clientHeight < scrollHeight - 5);
  }

  useEffect(() => {
    checkScroll(giveScrollRef.current, setShowGiveArrow);
    checkScroll(getScrollRef.current, setShowGetArrow);
  }, [counterpartId, myTiles.length, theirTiles.length]);

  function toggle(list: number[], setList: (v: number[]) => void, index: number) {
    setList(list.includes(index) ? list.filter((i) => i !== index) : [...list, index]);
  }

  async function handleSend() {
    if (me.bankrupt || !counterpart || counterpart.bankrupt || !counterpartId || sending) return;
    setSending(true);

    if (initialData?.tradeId) {
      await respondToTrade(initialData.tradeId, false);
    }

    const ok = await proposeTrade(
      counterpartId,
      { money: offerMoney, tiles: offerTiles },
      { money: requestMoney, tiles: requestTiles }
    );

    setSending(false);
    if (ok) onClose();
  }

  if (me.bankrupt || others.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-x-hidden cursor-pointer"
      onClick={onClose}
    >
      <div
        className="border border-amber bg-ink-raised-2 p-5 w-full max-w-xl shadow-2xl flex flex-col gap-4 animate-fade-in overflow-x-hidden cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-ink-border pb-2">
          <p className="text-xs font-bold text-amber uppercase tracking-wider">
            {initialData?.tradeId ? "Counter Trade Agreement" : "Propose Trade Agreement"}
          </p>
          <button onClick={onClose} className="text-xs text-slate hover:text-parchment cursor-pointer">✕</button>
        </div>

        <div>
          <p className="text-[11px] text-slate uppercase tracking-wider mb-1.5">Select Partner</p>
          <div className="flex gap-2 flex-wrap">
            {others.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setCounterpartId(p.id);
                  setRequestTiles([]);
                  setRequestMoney((prev) => Math.min(Math.max(0, p.money), prev));
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 border text-xs cursor-pointer transition-colors ${counterpartId === p.id ? "border-amber bg-amber/10 text-parchment font-medium" : "border-ink-border bg-ink/40 text-slate hover:border-slate"
                  }`}
              >
                <AvatarBadge id={p.avatar} size={22} />
                {p.nickname}
              </button>
            ))}
          </div>
        </div>

        {counterpart && (
          <div className="grid grid-cols-2 gap-4 my-1 overflow-x-hidden">
            {/* You Give */}
            <div className="flex flex-col gap-2.5 p-1 overflow-x-hidden relative">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-signal">You Give</p>
                <span className="text-[10px] font-mono text-slate">Bal: ${me.money.toLocaleString()}</span>
              </div>

              <MoneyControls
                amount={offerMoney}
                maxBalance={me.money}
                accent="signal"
                onChange={setOfferMoney}
                onSubmit={handleSend}
              />

              <div
                ref={giveScrollRef}
                onScroll={(e) => checkScroll(e.currentTarget, setShowGiveArrow)}
                className="flex flex-col gap-1.5 max-h-44 overflow-y-auto overflow-x-hidden pr-1 scrollbar-none [&::-webkit-scrollbar]:hidden relative"
              >
                {myTiles.map((t) => {
                  const isSelected = offerTiles.includes(t.index);
                  const amount = Math.floor((Math.floor((t.price ?? 0) / 2) * 1.1));
                  const isMortgaged = Boolean(room.mortgaged[t.index]);
                  const flagSrc = getTileFlag(t.name);

                  return (
                    <div
                      key={t.index}
                      onClick={() => toggle(offerTiles, setOfferTiles, t.index)}
                      title={isMortgaged ? `This property is mortgaged and will require paying $${amount} to unmortgage it` : t.name}
                      className={`flex items-center gap-2 py-1.5 px-1 cursor-pointer transition-all duration-200 transform ${isSelected
                        ? "text-signal font-semibold translate-x-2"
                        : "text-parchment/80 hover:text-parchment hover:translate-x-1"
                        }`}
                    >
                      {flagSrc ? (
                        <div className="w-5 h-5 rounded-full overflow-hidden border border-ink-border shrink-0 flex items-center justify-center bg-ink">
                          <img src={flagSrc} alt="" className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-5 h-5 rounded-full bg-ink-border/40 shrink-0 flex items-center justify-center text-[9px] font-mono">🏠</div>
                      )}
                      <span className="text-xs truncate">{t.name}</span>
                      {isMortgaged && (
                        <span className="ml-auto text-amber">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.75}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-4.5 h-4.5"
                            xmlns="http://www.w3.org/2000/svg"
                          >{/* Clean House Outline */}
                            <path d="M3 10.5L12 3l9 7.5" />
                            <path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9" />

                            {/* Centered Dollar Sign */}
                            <path d="M12 9.5v8" />
                            <path d="M14.5 11.5c0-1-1.1-1.5-2.5-1.5s-2.5.5-2.5 1.5 1.1 1.5 2.5 1.5 2.5.5 2.5 1.5-1.1 1.5-2.5 1.5-2.5-.5-2.5-1.5" />
                          </svg>
                        </span>
                      )}
                    </div>
                  );
                })}
                {myTiles.length === 0 && <p className="text-[11px] text-slate italic py-2">No tradeable properties.</p>}
              </div>

              {showGiveArrow && (
                <div className="absolute bottom-1 right-2 pointer-events-none text-signal animate-bounce text-xs font-bold">
                  ▼
                </div>
              )}
            </div>

            {/* You Get */}
            <div className="flex flex-col gap-2.5 p-1 overflow-x-hidden relative">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-teal">You Get</p>
                <span className="text-[10px] font-mono text-slate">Bal: ${counterpart.money.toLocaleString()}</span>
              </div>

              <MoneyControls
                amount={requestMoney}
                maxBalance={counterpart.money}
                accent="teal"
                onChange={setRequestMoney}
                onSubmit={handleSend}
              />

              <div
                ref={getScrollRef}
                onScroll={(e) => checkScroll(e.currentTarget, setShowGetArrow)}
                className="flex flex-col gap-1.5 max-h-44 overflow-y-auto overflow-x-hidden pr-1 scrollbar-none [&::-webkit-scrollbar]:hidden relative"
              >
                {theirTiles.map((t) => {
                  const isSelected = requestTiles.includes(t.index);
                  const amount = Math.floor((Math.floor((t.price ?? 0) / 2) * 1.1));
                  const isMortgaged = Boolean(room.mortgaged[t.index]);
                  const flagSrc = getTileFlag(t.name);

                  return (
                    <div
                      key={t.index}
                      onClick={() => toggle(requestTiles, setRequestTiles, t.index)}
                      title={isMortgaged ? `This property is mortgaged and will require paying $${amount} to unmortgage it` : t.name}
                      className={`flex items-center gap-2 py-1.5 px-1 cursor-pointer transition-all duration-200 transform ${isSelected
                        ? "text-teal font-semibold translate-x-2"
                        : "text-parchment/80 hover:text-parchment hover:translate-x-1"
                        }`}
                    >
                      {flagSrc ? (
                        <div className="w-5 h-5 rounded-full overflow-hidden border border-ink-border shrink-0 flex items-center justify-center bg-ink">
                          <img src={flagSrc} alt="" className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-5 h-5 rounded-full bg-ink-border/40 shrink-0 flex items-center justify-center text-[9px] font-mono">🏠</div>
                      )}
                      <span className="text-xs truncate">{t.name}</span>
                      {isMortgaged && (
                        <span className="ml-auto text-amber">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.75}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-4.5 h-4.5"
                            xmlns="http://www.w3.org/2000/svg"
                          >{/* Clean House Outline */}
                            <path d="M3 10.5L12 3l9 7.5" />
                            <path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9" />

                            {/* Centered Dollar Sign */}
                            <path d="M12 9.5v8" />
                            <path d="M14.5 11.5c0-1-1.1-1.5-2.5-1.5s-2.5.5-2.5 1.5 1.1 1.5 2.5 1.5 2.5.5 2.5 1.5-1.1 1.5-2.5 1.5-2.5-.5-2.5-1.5" />
                          </svg>
                        </span>
                      )}
                    </div>
                  );
                })}
                {theirTiles.length === 0 && <p className="text-[11px] text-slate italic py-2">Nothing tradeable.</p>}
              </div>

              {showGetArrow && (
                <div className="absolute bottom-1 right-2 pointer-events-none text-teal animate-bounce text-xs font-bold">
                  ▼
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-2 border-t border-ink-border">
          <button onClick={onClose} className="flex-1 border border-ink-border py-1.5 text-xs text-slate hover:text-parchment cursor-pointer transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSend}
            disabled={!counterpartId || sending}
            className="flex-1 bg-amber text-ink py-1.5 text-xs font-bold disabled:opacity-40 hover:opacity-90 transition-opacity cursor-pointer shadow-md"
          >
            {sending ? "Dispatching…" : initialData?.tradeId ? "Send Counter Offer" : "Dispatch Offer"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TradePanel({ room, me }: { room: Room; me: Player }) {
  const { respondToTrade, cancelTrade } = useRoom();
  const [composerOpen, setComposerOpen] = useState(false);
  const [counterData, setCounterData] = useState<{ tradeId?: string; counterpartId: string; offerMoney: number; offerTiles: number[]; requestMoney: number; requestTiles: number[] } | undefined>(undefined);

  const allTrades = room.trades;
  const totalActiveCount = allTrades.length;

  const tradesScrollRef = useRef<HTMLDivElement>(null);
  const [showTradesArrow, setShowTradesArrow] = useState(false);

  function checkTradesScroll(el: HTMLDivElement | null) {
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    setShowTradesArrow(scrollHeight > clientHeight && scrollTop + clientHeight < scrollHeight - 5);
  }

  useEffect(() => {
    checkTradesScroll(tradesScrollRef.current);
  }, [allTrades.length]);

  function handleOpenNew() {
    if (me.bankrupt) return;
    setCounterData(undefined);
    setComposerOpen(true);
  }

  function handleCounter(t: TradeOffer) {
    if (me.bankrupt) return;
    setCounterData({
      tradeId: t.id,
      counterpartId: t.fromId,
      offerMoney: t.request.money,
      offerTiles: [...t.request.tiles],
      requestMoney: t.offer.money,
      requestTiles: [...t.offer.tiles],
    });
    setComposerOpen(true);
  }

  return (
    <>
      <div className="border border-ink-border bg-ink-raised p-3 h-full flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <p className="text-xs font-semibold text-slate uppercase tracking-wider">Active Trades</p>
            {totalActiveCount > 0 && (
              <span className="text-[10px] font-mono font-bold bg-amber/20 text-amber px-1.5 py-0.2 rounded-full">
                {totalActiveCount}
              </span>
            )}
          </div>
          {!me.bankrupt && (
            <button
              onClick={handleOpenNew}
              className="text-xs font-medium text-amber hover:text-amber/80 transition-colors cursor-pointer"
            >
              + Propose
            </button>
          )}
        </div>

        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
          <div
            ref={tradesScrollRef}
            onScroll={(e) => checkTradesScroll(e.currentTarget)}
            className="flex flex-col gap-2 flex-1 min-h-0 overflow-y-auto pr-1 scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            {allTrades.map((t) => (
              <TradeCard
                key={t.id}
                trade={t}
                players={room.players}
                mortgaged={room.mortgaged}
                currentUserId={me.id}
                onAccept={() => respondToTrade(t.id, true)}
                onDecline={() => respondToTrade(t.id, false)}
                onCounter={() => handleCounter(t)}
                onCancel={() => cancelTrade(t.id)}
              />
            ))}

            {totalActiveCount === 0 && (
              <p className="text-xs text-slate italic py-4 text-center my-auto">No active trades currently open.</p>
            )}
          </div>

          {showTradesArrow && (
            <div className="absolute bottom-1 right-2 pointer-events-none text-amber animate-bounce text-xs font-bold bg-ink/80 px-1.5 pt-1 pb-0.5 rounded-full shadow">
              ▼
            </div>
          )}
        </div>
      </div>

      {composerOpen && !me.bankrupt && (
        <TradeComposer
          room={room}
          me={me}
          players={room.players}
          initialData={counterData}
          onClose={() => {
            setComposerOpen(false);
            setCounterData(undefined);
          }}
        />
      )}
    </>
  );
}