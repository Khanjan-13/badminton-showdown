import { Trophy } from 'lucide-react';
import Card from '../common/Card';

export default function LeaderboardTable({
  entries = [],
  showPodium = false,
  compact = false,
}) {
  const topThree = entries.slice(0, 3);

  return (
    <div className="space-y-5">
      {showPodium && topThree.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {topThree.map((entry) => {
            const isFirst = entry.rank === 1;
            return (
              <Card
                key={entry.teamId}
                padding="p-5"
                className={
                  isFirst
                    ? 'border-[#2563EB]/30 bg-blue-50/25 ring-1 ring-[#2563EB]/10'
                    : ''
                }
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold ${
                      isFirst
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-neutral-100 text-[#1D1D1F]'
                    }`}
                  >
                    <Trophy className="h-3 w-3" />
                    Rank #{entry.rank}
                  </span>
                  <span className="text-xs font-medium text-[#6E6E73] tabular-nums">
                    {entry.wins}W – {entry.losses}L
                  </span>
                </div>
                <div className="mt-3 text-lg font-semibold text-[#1D1D1F]">
                  {entry.teamName}
                </div>
                <div className="text-sm text-[#6E6E73]">{entry.playersLabel}</div>
                <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3 text-xs text-[#6E6E73]">
                  <span>Played: {entry.matchesPlayed}</span>
                  <span className="font-semibold text-[#1D1D1F] tabular-nums">
                    Diff: {entry.pointDifference > 0 ? `+${entry.pointDifference}` : entry.pointDifference}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card padding="p-0" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200/80 bg-[#FBFBFD] text-xs font-semibold text-[#6E6E73]">
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Team</th>
                {!compact && <th className="px-4 py-3">Players</th>}
                <th className="px-4 py-3 text-right">Played</th>
                <th className="px-4 py-3 text-right">W</th>
                <th className="px-4 py-3 text-right">L</th>
                {!compact && <th className="px-4 py-3 text-right">PF</th>}
                {!compact && <th className="px-4 py-3 text-right">PA</th>}
                <th className="px-4 py-3 text-right">Diff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {entries.map((row) => (
                <tr
                  key={row.teamId}
                  className="transition-colors hover:bg-neutral-50/80"
                >
                  <td className="px-4 py-3 font-semibold text-[#1D1D1F] tabular-nums">
                    #{row.rank}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#1D1D1F]">
                      {row.teamName}
                    </div>
                    {compact && (
                      <div className="text-xs text-[#6E6E73]">
                        {row.playersLabel}
                      </div>
                    )}
                  </td>
                  {!compact && (
                    <td className="px-4 py-3 text-[#6E6E73]">
                      {row.playersLabel}
                    </td>
                  )}
                  <td className="px-4 py-3 text-right text-[#424245] tabular-nums">
                    {row.matchesPlayed}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums">
                    {row.wins}
                  </td>
                  <td className="px-4 py-3 text-right text-[#6E6E73] tabular-nums">
                    {row.losses}
                  </td>
                  {!compact && (
                    <td className="px-4 py-3 text-right text-[#424245] tabular-nums">
                      {row.pointsScored}
                    </td>
                  )}
                  {!compact && (
                    <td className="px-4 py-3 text-right text-[#424245] tabular-nums">
                      {row.pointsConceded}
                    </td>
                  )}
                  <td
                    className={`px-4 py-3 text-right font-semibold tabular-nums ${
                      row.pointDifference > 0
                        ? 'text-emerald-700'
                        : row.pointDifference < 0
                          ? 'text-red-600'
                          : 'text-[#6E6E73]'
                    }`}
                  >
                    {row.pointDifference > 0
                      ? `+${row.pointDifference}`
                      : row.pointDifference}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
