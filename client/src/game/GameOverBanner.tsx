import { BOARD, groupHouseCost } from "./board/data";
import { AvatarBadge } from "./avatars";
import type { Player, Room } from "../types";

function netWorth(room: Room, player: Player): number {
  let total = player.money;
  BOARD.forEach((tile) => {
    if (room.ownership[tile.index] !== player.id) return;
    const mortgaged = Boolean(room.mortgaged[tile.index]);
    total += mortgaged ? Math.floor((tile.price ?? 0) / 2) : tile.price ?? 0;
    const houses = room.houses[tile.index] ?? 0;
    if (houses > 0 && tile.group) total += houses * groupHouseCost(tile.group);
  });
  return total;
}

export default function GameOverBanner({ room, onReturnToLobby }: { room: Room; onReturnToLobby: () => void }) {
  const winnerName =
    room.mode === "teams"
      ? room.teams.find((t) => t.id === room.winnerTeamId)?.name ?? "A team"
      : room.players.find((p) => p.id === room.winnerId)?.nickname ?? "Someone";

  const standings = [...room.players].sort((a, b) => netWorth(room, b) - netWorth(room, a));

  return (
    <div
      onClick={onReturnToLobby}
      className="fixed inset-0 z-50 bg-ink/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="border border-amber bg-ink-raised-2 p-6 w-full max-w-md shadow-2xl animate-fade-in cursor-default"
      >
        <div className="text-center mb-5">
          <p className="text-xs text-amber font-semibold uppercase tracking-widest mb-1">Game over</p>
          <p className="font-display text-3xl text-parchment">{winnerName} wins!</p>
        </div>
        <div className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto pr-1">
          {standings.map((p, i) => (
            <div key={p.id} className="bg-ink/60 border border-ink-border px-3 py-2 flex items-center gap-3 text-sm">
              <span className="text-slate font-mono text-xs w-4 text-right">{i + 1}</span>
              <AvatarBadge id={p.avatar} size={28} />
              <span className={`flex-1 truncate ${p.bankrupt ? "text-slate line-through" : "text-parchment font-medium"}`}>
                {p.nickname}
              </span>
              <span className="tabular-nums font-mono text-amber">${netWorth(room, p).toLocaleString()}</span>
            </div>
          ))}
        </div>
        <button
          onClick={onReturnToLobby}
          className="mt-5 w-full cursor-pointer bg-amber text-ink font-bold py-2.5 text-xs uppercase tracking-wider hover:opacity-90 transition-opacity shadow-md"
        >
          Return to Lobby
        </button>
      </div>
    </div>
  );
}