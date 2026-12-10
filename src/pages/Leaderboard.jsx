import { useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import AppLayout from '../components/layout/AppLayout';
import PageHeader from '../components/layout/PageHeader';
import LeaderboardTable from '../components/leaderboard/LeaderboardTable';
import Button from '../components/common/Button';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/common/StateMessage';
import { useAsyncData } from '../hooks/useAsyncData';
import * as tournamentService from '../services/tournamentService';

export default function Leaderboard() {
  const fetcher = useCallback(() => tournamentService.getLeaderboard(), []);
  const { data, loading, refreshing, error, reload, refresh } =
    useAsyncData(fetcher);

  const entries = data || [];

  return (
    <AppLayout>
      <PageHeader
        title="Tournament Leaderboard"
        description="Official standings sourced directly from tournament match results."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            onClick={refresh}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Standings
          </Button>
        }
      />

      {loading ? (
        <LoadingState message="Loading official standings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : entries.length === 0 ? (
        <EmptyState
          title="No standings available yet"
          description="Standings will populate once teams and match results are recorded."
        />
      ) : (
        <LeaderboardTable entries={entries} showPodium />
      )}
    </AppLayout>
  );
}
