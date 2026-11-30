import { useEffect, useRef, useState, type ReactNode } from "react";
import { BOARD, GROUPS, groupHouseCost, HOUSE_RENT_MULTIPLIERS, TRANSIT_RENTS, type BoardTile } from "./data";
import { ownsWholeGroup } from "./economy";
import { gridPosition, edgeOf, type Edge } from "./layout";
import Tile from "./Tile";
import { avatarColor, AvatarBadge } from "../avatars";
import type { Player, Room } from "../../types";

const HOTEL_LEVEL = 5;

function ownedCountOfKind(ownership: Record<number, string>, ownerId: string, kind: BoardTile["kind"]): number {
  return BOARD.filter((t) => t.kind === kind && ownership[t.index] === ownerId).length;
}

function getEffectiveRent(
  tile: BoardTile,
  ownerId?: string,
  houses: number = 0,
  ownership?: Record<number, string>,
  room?: Room
): number | undefined {
  if (!ownerId || !ownership) return undefined;
  if (room && room.mortgaged && room.mortgaged[tile.index]) return 0;

  if (room && room.players) {
    const owner = room.players.find((p) => p.id === ownerId);
    if (owner && owner.inJail) return 0;
  }

  if (tile.kind === "property") {
    const base = tile.rent ?? 0;
    if (houses > 0) {
      const multiplier = HOUSE_RENT_MULTIPLIERS[Math.min(houses, HOTEL_LEVEL) - 1] ?? 5;
      return base * multiplier;
    }
    const hasWholeGroup = room ? ownsWholeGroup(room, tile, ownerId) : false;
    return hasWholeGroup ? base * 2 : base;
  }

  if (tile.kind === "transit") {
    const count = ownedCountOfKind(ownership, ownerId, "transit");
    return TRANSIT_RENTS[Math.min(Math.max(count - 1, 0), TRANSIT_RENTS.length - 1)] ?? 25;
  }

  return undefined;
}

function getTooltipPositionClass(index: number, edge: Edge): string {
  // Corners anchor inward diagonally
  if (index === 0 || index === 1) return "bottom-full right-0 mb-0.5";
  if (index === 10 || index === 9) return "bottom-full left-0 mb-0.5";
  if (index === 11 || index === 19) return `left-full ${index === 11 ? "bottom-0" : "top-0"} ml-0.5`;
  if (index === 20 || index === 21) return "top-full left-0 mt-0.5";
  if (index === 30 || index === 29) return "top-full right-0 mt-0.5";
  if (index === 31 || index === 39) return `right-full ${index === 31 ? "top-0" : "bottom-0"} mr-0.5`;

  switch (edge) {
    case "bottom":
      return "bottom-full left-1/2 -translate-x-1/2 mb-0.5";
    case "top":
      return "top-full left-1/2 -translate-x-1/2 mt-0.5";
    case "left":
      return "left-full top-1/2 -translate-y-1/2 ml-0.5";
    case "right":
      return "right-full top-1/2 -translate-y-1/2 mr-0.5";
  }
}

function TileInspectorTooltip({
  tile,
  edge,
  owner,
  houses,
  isMortgaged,
  currentRent,
  hasWholeGroup,
  transitCount,
  bountyPool,
}: {
  tile: BoardTile;
  edge: Edge;
  owner?: Player;
  houses: number;
  isMortgaged: boolean;
  currentRent?: number;
  hasWholeGroup: boolean;
  transitCount: number;
  bountyPool: number;
}) {
  const positionClass = getTooltipPositionClass(tile.index, edge);
  const groupInfo = tile.group ? GROUPS.find((g) => g.id === tile.group) : undefined;
  const houseCost = tile.group ? groupHouseCost(tile.group) : 0;
  const mortgageVal = tile.price ? Math.floor(tile.price / 2) : 0;
  const baseRent = tile.rent ?? 0;

  return (
    <div
      className={`pointer-events-none absolute z-50 w-52 rounded-md border border-amber/60 bg-ink-raised-2/95 backdrop-blur-sm p-2.5 shadow-2xl text-left text-parchment ${positionClass}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-ink-border pb-1.5 mb-1.5">
        <div className="min-w-0">
          <p className="text-xs font-bold text-parchment truncate leading-tight">{tile.name}</p>
          <p className="text-[10px] uppercase tracking-wider text-slate font-semibold mt-0.5">
            {groupInfo ? groupInfo.label : tile.kind}
          </p>
        </div>
        {tile.price !== undefined && (
          <span className="text-xs font-mono font-bold text-amber shrink-0">${tile.price}</span>
        )}
      </div>

      {/* Ownership & Live Rent Status */}
      {(tile.kind === "property" || tile.kind === "transit" || tile.kind === "utility") && (
        <div className="flex items-center justify-between text-[11px] mb-1.5 bg-ink/60 px-2 py-1 rounded border border-ink-border/60">
          {owner ? (
            <>
              <span className="truncate font-medium" style={{ color: avatarColor(owner.avatar) }}>
                {owner.nickname}
              </span>
              {isMortgaged ? (
                <span className="text-[10px] font-bold text-signal uppercase">Mortgaged ($0)</span>
              ) : owner.inJail ? (
                <span className="text-[10px] font-bold text-signal">Jailed ($0)</span>
              ) : currentRent !== undefined ? (
                <span className="font-mono font-bold text-teal">Rent: ${currentRent}</span>
              ) : (
                <span className="text-[10px] text-slate">Active</span>
              )}
            </>
          ) : (
            <span className="text-slate italic uppercase">Unowned</span>
          )}
        </div>
      )}

      {/* Property Rent Schedule */}
      {tile.kind === "property" && (
        <div className="flex flex-col gap-0.5 text-[10px] font-mono">
          <div className={`flex justify-between px-1 rounded ${owner && !isMortgaged && houses === 0 && !hasWholeGroup ? "bg-amber/20 text-amber font-bold" : "text-slate"}`}>
            <span>Base Rent</span>
            <span>${baseRent}</span>
          </div>
          <div className={`flex justify-between px-1 rounded ${owner && !isMortgaged && houses === 0 && hasWholeGroup ? "bg-amber/20 text-amber font-bold" : "text-slate"}`}>
            <span>Full Group (2×)</span>
            <span>${baseRent * 2}</span>
          </div>
          {[1, 2, 3, 4].map((h) => {
            const rentVal = baseRent * HOUSE_RENT_MULTIPLIERS[h - 1];
            const isActive = owner && !isMortgaged && houses === h;
            return (
              <div
                key={h}
                className={`flex justify-between px-1 rounded ${isActive ? "bg-amber/20 text-amber font-bold" : "text-parchment/80"}`}
              >
                <span>{h} {h === 1 ? "House" : "Houses"}</span>
                <span>${rentVal}</span>
              </div>
            );
          })}
          <div className={`flex justify-between px-1 rounded ${owner && !isMortgaged && houses >= HOTEL_LEVEL ? "bg-amber/20 text-amber font-bold" : "text-parchment/90 font-semibold"}`}>
            <span>Hotel</span>
            <span>${baseRent * HOUSE_RENT_MULTIPLIERS[4]}</span>
          </div>

          <div className="border-t border-ink-border/60 mt-1 pt-1 flex justify-between text-[10px] text-slate">
            <span>House: ${houseCost}</span>
            <span>Mortgage: ${mortgageVal}</span>
          </div>
        </div>
      )}

      {/* Transit Rent Schedule */}
      {tile.kind === "transit" && (
        <div className="flex flex-col gap-0.5 text-[10px] font-mono">
          {TRANSIT_RENTS.map((r, idx) => {
            const count = idx + 1;
            const isActive = owner && !isMortgaged && transitCount === count;
            return (
              <div
                key={count}
                className={`flex justify-between px-1 rounded ${isActive ? "bg-amber/20 text-amber font-bold" : "text-parchment/80"}`}
              >
                <span>{count} {count === 1 ? "Transit" : "Transits"}</span>
                <span>${r}</span>
              </div>
            );
          })}
          <div className="border-t border-ink-border/60 mt-1 pt-1 flex justify-between text-[10px] text-slate">
            <span>Mortgage</span>
            <span>${mortgageVal}</span>
          </div>
        </div>
      )}

      {/* Utility Rule */}
      {tile.kind === "utility" && (
        <div className="text-[10px] text-parchment/85 leading-snug space-y-1">
          <p>
            Charges landing player <span className="font-mono text-amber font-semibold">$20</span> per house and{" "}
            <span className="font-mono text-amber font-semibold">$40</span> per hotel they own.
          </p>
          <div className="border-t border-ink-border/60 pt-1 flex justify-between font-mono text-slate">
            <span>Mortgage</span>
            <span>${mortgageVal}</span>
          </div>
        </div>
      )}

      {/* Special / Corner / Tax / Card Tiles */}
      {tile.kind !== "property" && tile.kind !== "transit" && tile.kind !== "utility" && (
        <div className="text-[10px] text-parchment/85 leading-snug">
          {tile.index === 20 ? (
            <p>
              Collect the current <span className="font-mono font-bold text-amber">${bountyPool}</span> Bounty Pool, then skip your next turn.
            </p>
          ) : tile.index === 4 ? (
            <p>Pay <span className="font-mono font-bold text-signal">5%</span> of your current cash into the Bounty Pool.</p>
          ) : tile.kind === "tax" && tile.taxAmount ? (
            <p>Pay <span className="font-mono font-bold text-signal">${tile.taxAmount}</span> into the Bounty Pool.</p>
          ) : tile.kind === "twist" ? (
            <p>Triggers a random Twist event such as cash penalty, shortcut, detour, or surprise teleport.</p>
          ) : tile.kind === "treasure" ? (
            <p>Grants a random Treasure reward like cash bonus, player gifts, or a Prison Escape Pass.</p>
          ) : tile.kind === "jail" ? (
            <p>Locked in! Your owned properties collect <span className="font-mono font-bold text-signal">$0</span> rent while you're <span className="font-mono font-bold text-signal">jailed</span>.</p>
          ) : tile.kind === "wager" ? (
            <p>Gamble cash: roll <span className="font-mono font-bold text-amber">8</span> or <span className="font-mono font-bold text-amber">8+</span> to <span className="font-mono font-bold text-amber">double</span> your bet!</p>
          ) : (
            <p>Landing here grants a <span className="font-mono font-bold text-amber">$500</span> cash bonus!</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function Board({
  players,
  ownership,
  houses,
  mortgaged = {},
  bountyPool = 100,
  children,
}: {
  players: Player[];
  ownership: Record<number, string>;
  houses: Record<number, number>;
  mortgaged: Record<number, boolean>;
  bountyPool?: number;
  children: ReactNode;
}) {
  const prevCompletedGroupsRef = useRef<Record<string, string>>({});
  const isFirstRenderRef = useRef(true);
  const [flashingGroups, setFlashingGroups] = useState<Record<string, string>>({});
  const [hoveredTileIndex, setHoveredTileIndex] = useState<number | null>(null);

  useEffect(() => {
    const currentCompleted: Record<string, string> = {};

    for (const group of GROUPS) {
      const groupTiles = BOARD.filter((t) => t.group === group.id);
      if (groupTiles.length === 0) continue;

      const firstOwner = ownership[groupTiles[0].index];
      if (!firstOwner) continue;

      const allOwnedBySame = groupTiles.every((t) => ownership[t.index] === firstOwner);
      if (allOwnedBySame) {
        currentCompleted[group.id] = firstOwner;
      }
    }

    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      prevCompletedGroupsRef.current = currentCompleted;
      return;
    }

    const newlyCompleted: Record<string, string> = {};
    for (const [groupId, ownerId] of Object.entries(currentCompleted)) {
      if (prevCompletedGroupsRef.current[groupId] !== ownerId) {
        const owner = players.find((p) => p.id === ownerId);
        if (owner) {
          newlyCompleted[groupId] = avatarColor(owner.avatar);
        }
      }
    }

    prevCompletedGroupsRef.current = currentCompleted;

    if (Object.keys(newlyCompleted).length > 0) {
      setFlashingGroups((prev) => ({ ...prev, ...newlyCompleted }));

      const timer = setTimeout(() => {
        setFlashingGroups((prev) => {
          const next = { ...prev };
          for (const groupId of Object.keys(newlyCompleted)) {
            delete next[groupId];
          }
          return next;
        });
      }, 2000);

      return () => clearTimeout(timer);
    }
  }, [ownership, players]);

  const byPosition = new Map<number, Player[]>();
  players.forEach((p) => {
    const list = byPosition.get(p.position) ?? [];
    list.push(p);
    byPosition.set(p.position, list);
  });
  const playerById = new Map(players.map((p) => [p.id, p]));

  const mockRoom = {
    players,
    ownership,
    houses,
    mortgaged,
    mode: "standard",
  } as unknown as Room;

  return (
    <div className="w-full h-full flex items-center justify-center @container-size">
      <div
        className="grid bg-ink border border-ink-border rounded-lg p-1 shadow-2xl relative select-none shrink-0"
        style={{
          width: "min(100cqw, 100cqh)",
          height: "min(100cqw, 100cqh)",
          gridTemplateColumns: "1.2fr repeat(9, 1fr) 1.2fr",
          gridTemplateRows: "1.2fr repeat(9, 1fr) 1.2fr",
          gap: "2px",
          containerType: "size",
        }}
      >
        {BOARD.map((tile) => {
          const pos = gridPosition(tile.index);
          const edge = edgeOf(tile.index);
          const isCorner = tile.index % 10 === 0;
          const ownerId = ownership[tile.index];
          const owner = ownerId ? playerById.get(ownerId) : undefined;
          const occupants = byPosition.get(tile.index) ?? [];
          const tileHouses = houses[tile.index] ?? 0;
          const isMortgaged = Boolean(mortgaged[tile.index]);
          const currentRent = getEffectiveRent(tile, ownerId, tileHouses, ownership, mockRoom);
          const isHovered = hoveredTileIndex === tile.index;

          // Check if tile group is currently flashing
          const groupFlashColor = tile.group ? flashingGroups[tile.group] : undefined;

          return (
            <div
              key={tile.index}
              style={{ gridRow: pos.row, gridColumn: pos.col }}
              className={`min-w-0 min-h-0 relative ${isHovered ? "z-40" : ""}`}
              onMouseEnter={() => setHoveredTileIndex(tile.index)}
              onMouseLeave={() => setHoveredTileIndex((curr) => (curr === tile.index ? null : curr))}
            >
              <Tile
                tile={tile}
                edge={edge}
                occupants={[]}
                isCorner={isCorner}
                ownerColor={owner ? avatarColor(owner.avatar) : undefined}
                houses={tileHouses}
                rent={currentRent}
                bountyPool={tile.index === 20 ? bountyPool : undefined}
                groupFlashColor={groupFlashColor}
              />

              {/* Hover-Only Tile & Rent Inspector Tooltip */}
              {isHovered && (
                <TileInspectorTooltip
                  tile={tile}
                  edge={edge}
                  owner={owner}
                  houses={tileHouses}
                  isMortgaged={isMortgaged}
                  currentRent={currentRent}
                  hasWholeGroup={Boolean(ownerId && ownsWholeGroup(mockRoom, tile, ownerId))}
                  transitCount={ownerId ? ownedCountOfKind(ownership, ownerId, "transit") : 0}
                  bountyPool={bountyPool}
                />
              )}

              {/* Overlapping Stacked Token Layout */}
              {occupants.length > 0 && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                  <div className="flex items-center justify-center -space-x-4">
                    {occupants.map((p, index) => (
                      <div
                        key={p.id}
                        className="w-6 h-6 rounded-full border-2 border-gray-300 flex items-center justify-center shrink-0 shadow-md overflow-hidden pointer-events-auto transition-transform hover:scale-110 hover:z-30"
                        style={{
                          backgroundColor: avatarColor(p.avatar),
                          zIndex: index,
                        }}
                        title={p.nickname}
                      >
                        <AvatarBadge id={p.avatar} size={32} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <div
          style={{ gridRow: "2 / 11", gridColumn: "2 / 11" }}
          className="flex items-center justify-center p-2 bg-ink/40 rounded border border-ink-border/30 overflow-hidden"
        >
          {children}
        </div>
      </div>
    </div>
  );
}