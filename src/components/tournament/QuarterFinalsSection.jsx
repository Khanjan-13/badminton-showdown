import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Trophy } from 'lucide-react';
import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import { formatPlayers } from '../../utils/formatters';

export default function QuarterFinalsSection({
  quarterFinals,
  assignedCourtId = null,
  showWhenUnconfigured = false,
}) {
  if (!quarterFinals) return null;

  const {
    hasGroups,
    groupStageComplete,
    totalGroupMatches,
    completedGroupMatches,
    groups = [],
    quarterFinalMatches = [],
    projectedMatchups = [],
  } = quarterFinals;

  if (!hasGroups && quarterFinalMatches.length === 0) {
    if (!showWhenUnconfigured) return null;

    return (
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1D1D1F]">
            <Trophy className="h-4 w-4 text-[#2563EB]" />
            <span>Quarter-Finals (Groups A–D)</span>
          </div>
          <span className="rounded-md border border-neutral-200 bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
            Awaiting Group Stage
          </span>
        </div>
        <Card padding="p-5">
          <p className="text-sm text-[#6E6E73]">
            Top 2 teams from each group (Group A, Group B, Group C, and Group D) will automatically qualify for the Quarter-Finals here once group assignments are set and group matches conclude.
          </p>
        </Card>
      </section>
    );
  }

  const hasLiveQfMatches = quarterFinalMatches.length > 0;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#2563EB]" />
          <h2 className="text-base font-semibold text-[#1D1D1F]">
            Quarter-Finals &amp; Group Standings
          </h2>
        </div>

        {groupStageComplete || hasLiveQfMatches ? (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Group Stage Complete • Top 2 Qualified
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-[#6E6E73]">
            <Clock className="h-3.5 w-3.5" />
            Group Stage: {completedGroupMatches}/{totalGroupMatches} Completed
          </span>
        )}
      </div>

      {/* Group A, B, C, D Standings */}
      {hasGroups && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {groups.map((group) => (
            <Card key={group.groupName} padding="p-4">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-2.5">
                <span className="text-sm font-semibold text-[#1D1D1F]">
                  Group {group.groupName}
                </span>
                <span className="text-[11px] font-medium text-[#86868B]">
                  Top 2 advance
                </span>
              </div>

              {group.teams.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#86868B]">
                  No teams in Group {group.groupName}
                </p>
              ) : (
                <ul className="mt-2.5 space-y-1.5">
                  {group.teams.map((team) => (
                    <li
                      key={team.teamId}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                        team.qualified
                          ? 'border-emerald-200/80 bg-emerald-50/50'
                          : 'border-neutral-100 bg-[#FBFBFD]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[#1D1D1F] tabular-nums">
                            #{team.groupRank}
                          </span>
                          <span className="truncate font-semibold text-[#1D1D1F]">
                            {team.teamName}
                          </span>
                          {team.qualified && (
                            <span className="rounded bg-emerald-100 px-1 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Q
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[11px] text-[#6E6E73]">
                          {team.playersLabel}
                        </div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="font-semibold text-[#1D1D1F]">
                          {team.wins}W-{team.losses}L
                        </div>
                        <div className="text-[11px] text-[#6E6E73]">
                          {team.pointDifference > 0
                            ? `+${team.pointDifference}`
                            : team.pointDifference}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Quarter-Final Matchups */}
      {(hasLiveQfMatches || groupStageComplete) && (
        <div>
          <h3 className="mb-3 text-sm font-semibold text-[#1D1D1F]">
            Quarter-Final Bracket
          </h3>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {hasLiveQfMatches
              ? quarterFinalMatches.map((match) => {
                  const canScore =
                    assignedCourtId != null &&
                    Number(match.courtId) === Number(assignedCourtId);

                  return (
                    <Card key={match.id} padding="p-4">
                      <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-2.5">
                        <span className="text-xs font-semibold text-[#1D1D1F]">
                          {match.displayId || match.id} • Court {match.courtId}
                        </span>
                        <StatusBadge status={match.status} />
                      </div>

                      <div className="mt-3 space-y-2">
                        {[
                          { team: match.teamA, score: match.scoreA },
                          { team: match.teamB, score: match.scoreB },
                        ].map((side, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between rounded-lg bg-[#FBFBFD] px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-[#1D1D1F]">
                                {side.team?.name || 'TBD'}
                              </div>
                              <div className="truncate text-xs text-[#6E6E73]">
                                {formatPlayers(side.team)}
                              </div>
                            </div>
                            <span className="text-lg font-bold text-[#1D1D1F] tabular-nums">
                              {side.score}
                            </span>
                          </div>
                        ))}
                      </div>

                      {canScore && (
                        <div className="mt-3 flex justify-end">
                          <Link
                            to={`/referee/court/${assignedCourtId}?matchId=${match.id}`}
                          >
                            <ButtonInlineLink />
                          </Link>
                        </div>
                      )}
                    </Card>
                  );
                })
              : projectedMatchups.map((qf) => (
                  <Card key={qf.id} padding="p-4">
                    <div className="flex items-center justify-between border-b border-neutral-100 pb-2.5">
                      <span className="text-xs font-semibold text-[#1D1D1F]">
                        {qf.id} • {qf.label}
                      </span>
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#2563EB]">
                        Court {qf.courtId}
                      </span>
                    </div>

                    <div className="mt-3 space-y-2">
                      {[
                        { seed: qf.seedA, team: qf.teamA },
                        { seed: qf.seedB, team: qf.teamB },
                      ].map((slot) => (
                        <div
                          key={slot.seed}
                          className="flex items-center justify-between rounded-lg bg-[#FBFBFD] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#1D1D1F]">
                              {slot.team?.teamName || 'TBD'}
                            </div>
                            <div className="truncate text-xs text-[#6E6E73]">
                              {slot.team?.playersLabel || 'Awaiting result'}
                            </div>
                          </div>
                          <span className="shrink-0 text-[11px] font-medium text-[#86868B]">
                            {slot.seed}
                          </span>
                        </div>
                      ))}
                    </div>
                  </Card>
                ))}
          </div>
        </div>
      )}
    </section>
  );
}

function ButtonInlineLink() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#1D4ED8]">
      Open Scoring
      <ArrowRight className="h-3.5 w-3.5" />
    </span>
  );
}
