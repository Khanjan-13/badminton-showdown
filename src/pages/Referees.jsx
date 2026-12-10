import { useCallback, useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import AppLayout from '../components/layout/AppLayout';
import PageHeader from '../components/layout/PageHeader';
import Card from '../components/common/Card';
import { ErrorState, LoadingState } from '../components/common/StateMessage';
import { useAsyncData } from '../hooks/useAsyncData';
import * as tournamentService from '../services/tournamentService';

export default function Referees() {
  const fetcher = useCallback(() => tournamentService.getReferees(), []);
  const { data, loading, error, reload } = useAsyncData(fetcher);
  const referees = useMemo(() => data || [], [data]);

  const groupedByCourt = useMemo(() => {
    return [1, 2, 3].map((courtId) => ({
      courtId,
      members: referees.filter((r) => r.courtId === courtId),
    }));
  }, [referees]);

  return (
    <AppLayout>
      <PageHeader
        title="Referees & Court Officials"
        description="Court assignments and active officiating status across all 3 courts."
      />

      {loading ? (
        <LoadingState message="Loading referee assignments..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <div className="space-y-6">
          {/* Court Assignment Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {groupedByCourt.map((group) => (
              <Card key={group.courtId} padding="p-5">
                <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#1D1D1F]">
                      Court {group.courtId}
                    </h2>
                    <p className="text-xs text-[#6E6E73]">
                      {group.members.length} assigned officials
                    </p>
                  </div>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                </div>

                <ul className="mt-3 divide-y divide-neutral-100">
                  {group.members.map((ref) => (
                    <li
                      key={ref.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <div className="text-sm font-medium text-[#1D1D1F]">
                          {ref.name}
                        </div>
                        <div className="text-xs text-[#6E6E73]">{ref.role}</div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          ref.active
                            ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700'
                            : 'border-neutral-200 bg-neutral-100 text-neutral-600'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            ref.active ? 'bg-emerald-500' : 'bg-neutral-400'
                          }`}
                        />
                        {ref.active ? 'Active' : 'Inactive'}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>

          {/* Complete Roster Table */}
          <Card padding="p-0" className="overflow-hidden">
            <div className="border-b border-neutral-100 px-5 py-4">
              <h2 className="text-sm font-semibold text-[#1D1D1F]">
                Officials Directory
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200/80 bg-[#FBFBFD] text-xs font-semibold text-[#6E6E73]">
                    <th className="px-4 py-3">Referee Name</th>
                    <th className="px-4 py-3">Assigned Court</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {referees.map((ref) => (
                    <tr
                      key={ref.id}
                      className="transition-colors hover:bg-neutral-50/80"
                    >
                      <td className="px-4 py-3 font-medium text-[#1D1D1F]">
                        {ref.name}
                      </td>
                      <td className="px-4 py-3 text-[#424245]">
                        Court {ref.courtId}
                      </td>
                      <td className="px-4 py-3 text-[#6E6E73]">{ref.role}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            ref.active
                              ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700'
                              : 'border-neutral-200 bg-neutral-100 text-neutral-600'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              ref.active ? 'bg-emerald-500' : 'bg-neutral-400'
                            }`}
                          />
                          {ref.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </AppLayout>
  );
}
