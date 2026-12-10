import {
  Users,
  Swords,
  CheckCircle2,
  Radio,
  Clock,
  LayoutGrid,
} from 'lucide-react';
import Card from '../common/Card';

export default function SummaryCards({ summary }) {
  if (!summary) return null;

  const items = [
    {
      label: 'Total Teams',
      value: summary.totalTeams,
      icon: Users,
      accent: 'text-[#2563EB] bg-blue-50',
    },
    {
      label: 'Total Matches',
      value: summary.totalMatches,
      icon: Swords,
      accent: 'text-neutral-700 bg-neutral-100',
    },
    {
      label: 'Completed',
      value: summary.completedMatches,
      icon: CheckCircle2,
      accent: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Live Now',
      value: summary.liveMatches,
      icon: Radio,
      accent: 'text-orange-600 bg-orange-50',
    },
    {
      label: 'Upcoming',
      value: summary.upcomingMatches,
      icon: Clock,
      accent: 'text-neutral-600 bg-neutral-100',
    },
    {
      label: 'Total Courts',
      value: summary.totalCourts,
      icon: LayoutGrid,
      accent: 'text-[#2563EB] bg-blue-50',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label} padding="p-4" className="transition hover:border-neutral-300">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6E6E73]">
                {item.label}
              </span>
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-lg ${item.accent}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="mt-2.5 text-2xl font-semibold tracking-tight text-[#1D1D1F] tabular-nums">
              {item.value}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
