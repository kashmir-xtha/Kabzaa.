import { useEffect, useRef, useState } from "react";
import { BOARD, groupHouseCost, type BoardTile } from "./board/data";
import { checkCanBuildHouse, checkCanMortgage, checkCanSellHouse, checkCanUnmortgage } from "./board/economy";
import { useToast } from "../components/Toast";
import type { Player, Room } from "../types";

function getGroupDetails(groupKey: string): { name: string; flag?: string } {
  const g = groupKey.toLowerCase();

  if (g === "nepal") return { name: "Nepal", flag: "/flags/nepal.png" };
  if (g === "russia") return { name: "Russia", flag: "/flags/russia.png" };
  if (g === "spain") return { name: "Spain", flag: "/flags/spain.png" };
  if (g === "germany") return { name: "Germany", flag: "/flags/germany.png" };
  if (g === "japan") return { name: "Japan", flag: "/flags/japan.png" };
  if (g === "uk") return { name: "United Kingdom", flag: "/flags/uk.png" };
  if (g === "uae") return { name: "UAE", flag: "/flags/uae.png" };
  if (g === "usa") return { name: "USA", flag: "/flags/usa.png" };

  if (g === "transit") return { name: "Transit Hubs" };
  if (g === "utility") return { name: "Utilities" };

  return { name: groupKey.charAt(0).toUpperCase() + groupKey.slice(1) };
}

export default function PropertiesPanel({
  room,
  me,
  onBuild,
  onSell,
  onMortgage,
  onUnmortgage,
}: {
  room: Room;
  me: Player;
  onBuild: (tileIndex: number) => void;
  onSell: (tileIndex: number) => void;
  onMortgage: (tileIndex: number) => void;
  onUnmortgage: (tileIndex: number) => void;
}) {
  const { push } = useToast();
  const owned = BOARD.filter((t) => room.ownership[t.index] === me.id);
  const ownedCount = (pid: string) => Object.values(room.ownership).filter((id) => id === pid).length;

  const groupedTiles: { [groupKey: string]: BoardTile[] } = {};
  for (const tile of owned) {
    const key = tile.group ?? tile.kind ?? "other";
    if (!groupedTiles[key]) groupedTiles[key] = [];
    groupedTiles[key].push(tile);
  }

  const isSpecialGroup = (key: string) => key === "transit" || key === "utility";

  const groupKeys = Object.keys(groupedTiles).sort((a, b) => {
    const aSpecial = isSpecialGroup(a);
    const bSpecial = isSpecialGroup(b);
    if (aSpecial !== bSpecial) return aSpecial ? 1 : -1;
    if (aSpecial && bSpecial) {
      if (a === b) return 0;
      return a === "transit" ? 1 : -1;
    }
    const countDiff = groupedTiles[b].length - groupedTiles[a].length;
    if (countDiff !== 0) return countDiff;

    const maxIndexA = Math.max(...groupedTiles[a].map((t) => t.index));
    const maxIndexB = Math.max(...groupedTiles[b].map((t) => t.index));
    return maxIndexB - maxIndexA;
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const [showArrow, setShowArrow] = useState(false);

  function checkScroll(el: HTMLDivElement | null) {
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    setShowArrow(scrollHeight > clientHeight && scrollTop + clientHeight < scrollHeight - 5);
  }

  useEffect(() => {
    checkScroll(scrollRef.current);
  }, [owned.length, groupKeys.length, room]);

  return (
    <div className="border border-ink-border bg-ink-raised p-3 flex-1 min-h-0 flex flex-col">
      <div className="flex items-center gap-2 mb-2">
        <p className="text-xs font-semibold text-slate uppercase tracking-wider">My Properties</p>
        {ownedCount(me.id) > 0 && (
          <span className="text-[10px] font-mono font-bold bg-amber/20 text-amber px-1.5 py-0.2 rounded-full">
            {ownedCount(me.id)}
          </span>
        )}
      </div>

      {owned.length === 0 ? (
        <p className="text-xs text-slate italic py-4 text-center my-auto">No properties held.</p>
      ) : (
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
          <div
            ref={scrollRef}
            onScroll={(e) => checkScroll(e.currentTarget)}
            className="flex flex-col gap-2.5 flex-1 min-h-0 overflow-y-auto pr-1 scrollbar-none [&::-webkit-scrollbar]:hidden"
          >
            {groupKeys.map((groupKey) => {
              const tilesInGroup = groupedTiles[groupKey];
              const { name: displayName, flag: flagSrc } = getGroupDetails(groupKey);
              const isTransitOrUtility = groupKey === "transit" || groupKey === "utility";
              const buildCost = groupHouseCost(groupKey);
              const sellRefund = Math.floor(buildCost / 2);

              const gridColsClass = groupKey === "transit"
                ? "grid-cols-4"
                : groupKey === "utility"
                  ? "grid-cols-2"
                  : "grid-cols-3";

              return (
                <div key={groupKey} className="border border-ink-border bg-ink/30 p-2 flex flex-col gap-2">
                  {/* Country / Group Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-ink-border/50 pb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      {!isTransitOrUtility && (
                        <div className="w-5 h-5 rounded-full overflow-hidden border border-ink-border shrink-0 flex items-center justify-center bg-ink">
                          {flagSrc ? (
                            <img src={flagSrc} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-[9px]">🌐</span>
                          )}
                        </div>
                      )}
                      {isTransitOrUtility && (
                        <div className="w-5 h-5 rounded-full overflow-hidden border border-ink-border shrink-0 flex items-center justify-center bg-ink">
                          {groupKey === "transit" ? (
                            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4">
                              <rect x="5" y="4" width="14" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                              <circle cx="8.5" cy="16.5" r="1.3" fill="currentColor" stroke="none" />
                              <circle cx="15.5" cy="16.5" r="1.3" fill="currentColor" stroke="none" />
                              <path d="M5 10h14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          ) : (
                            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4">
                              <path d="M13 3 L6 13 h5 l-1 8 8-11 h-5 Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                        </div>
                      )}
                      <span className="text-xs font-bold text-parchment uppercase tracking-wide truncate">
                        {displayName}
                      </span>
                    </div>

                    {!isTransitOrUtility && (
                      <div className="flex items-center gap-2 text-[10px] font-mono shrink-0">
                        <span className="text-teal" title="Build House Cost">
                          ▲${buildCost}
                        </span>
                        <span className="text-signal" title="Sell House Refund">
                          ▼${sellRefund}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* City Boxes Grid */}
                  <div className={`grid ${gridColsClass} gap-1.5`}>
                    {tilesInGroup.map((tile) => {
                      const isProperty = tile.kind === "property";
                      const houses = room.houses[tile.index] ?? 0;
                      const mortgaged = Boolean(room.mortgaged[tile.index]);
                      const buildCheck = isProperty ? checkCanBuildHouse(room, tile, me) : null;
                      const sellCheck = isProperty ? checkCanSellHouse(room, tile, me) : null;
                      const mortgageCheck = checkCanMortgage(room, tile, me);
                      const unmortgageCheck = checkCanUnmortgage(room, tile, me);

                      return (
                        <div
                          key={tile.index}
                          className={`border p-1.5 flex flex-col justify-between bg-ink/50 text-center ${!isTransitOrUtility ? "h-24" : ""} ${mortgaged ? "border-signal/50 opacity-80" : "border-ink-border"}`}
                        >
                          {/* Top Section: City Name & Fixed-Height House Indicator Row */}
                          <div className="flex flex-col items-center">
                            <span className="text-[11px] font-medium text-parchment leading-tight truncate w-full" title={tile.name}>
                              {tile.name}
                            </span>

                            <div className="flex items-center justify-center h-3.5">
                              {mortgaged ? (
                                <span className="text-[10px] text-signal font-semibold">Mortgaged</span>
                              ) : (
                                !isTransitOrUtility && (
                                  houses >= 5 ? (
                                    <span className="text-[8px] font-mono font-bold bg-amber/20 text-amber px-1.5 py-0.2 rounded border border-amber/40 tracking-wider">
                                      HOTEL
                                    </span>
                                  ) : (
                                    <div className="flex items-center gap-0.5">
                                      {Array.from({ length: 4 }).map((_, i) => (
                                        <span
                                          key={i}
                                          className={`w-2 h-2 rounded-xs transition-colors ${i < houses ? "bg-amber shadow-xs shadow-amber/50" : "bg-ink-border/40"}`}
                                          title={`${houses} House${houses > 1 ? "s" : ""}`}
                                        />
                                      ))}
                                    </div>
                                  )
                                )
                              )}
                            </div>
                          </div>

                          {/* Middle Section: Action Buttons Row (Sell / Build) */}
                          {!isTransitOrUtility && (
                            <div className="my-1">
                              {isProperty && !mortgaged ? (
                                <div className="grid grid-cols-2 gap-1">
                                  <button
                                    onClick={() => {
                                      if (sellCheck && !sellCheck.ok) {
                                        push(sellCheck.reason ?? "Cannot sell house", "error");
                                      } else {
                                        onSell(tile.index);
                                      }
                                    }}
                                    className={`${!sellCheck?.ok ? "opacity-30" : ""} bg-signal/20 border border-signal text-signal hover:bg-signal hover:text-ink py-1 font-bold transition-all cursor-pointer flex items-center justify-center rounded-xs`}
                                  >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                                      <path d="M12 21l9-10h-5V3H8v8H3l9 10z" />
                                    </svg>
                                  </button>
                                  <button
                                    onClick={() => {
                                      if (buildCheck && !buildCheck.ok) {
                                        push(buildCheck.reason ?? "Cannot build house", "error");
                                      } else {
                                        onBuild(tile.index);
                                      }
                                    }}
                                    className={`${!buildCheck?.ok ? "opacity-30" : ""} bg-teal/20 border border-teal text-teal hover:bg-teal hover:text-ink font-bold transition-all cursor-pointer flex items-center justify-center rounded-xs`}
                                  >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                                      <path d="M12 3L3 13h5v8h8v-8h5L12 3z" />
                                    </svg>
                                  </button>
                                </div>
                              ) : (
                                <div className="h-5.5" />
                              )}
                            </div>
                          )}

                          {/* Bottom Section: Mortgage / Unmortgage Button */}
                          <div>
                            {mortgaged ? (
                              <button
                                onClick={() => {
                                  if (!unmortgageCheck.ok) {
                                    push(unmortgageCheck.reason ?? "Cannot unmortgage", "error");
                                  } else {
                                    onUnmortgage(tile.index);
                                  }
                                }}
                                className={`${!unmortgageCheck.ok ? "opacity-30" : ""} w-full border border-teal text-teal hover:bg-teal/10 ${groupKey === "utility" ? "text-[10px] py-0.5" : "text-[8.5px]"} transition-colors cursor-pointer rounded-xs overflow-clip`}
                              >
                                Unmortgage (${unmortgageCheck.amount ?? ""})
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  if (!mortgageCheck.ok) {
                                    push(mortgageCheck.reason ?? "Cannot mortage", "error");
                                  } else {
                                    onMortgage(tile.index);
                                  }
                                }}
                                className={`${!mortgageCheck.ok ? "opacity-30" : ""} w-full border border-ink-border text-slate hover:border-amber hover:text-amber ${groupKey === "utility" ? "text-[10px] py-0.5" : "text-[8.5px]"} font-medium transition-colors cursor-pointer rounded-xs`}
                              >
                                Mortgage (+${mortgageCheck.amount ?? ""})
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {showArrow && (
            <div className="absolute bottom-1 right-2 pointer-events-none text-amber animate-bounce text-xs font-bold bg-ink/80 px-1.5 pt-1 pb-0.5 rounded-full shadow">
              ▼
            </div>
          )}
        </div>
      )}
    </div>
  );
}
