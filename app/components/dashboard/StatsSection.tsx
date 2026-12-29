import PerformanceAnalytics from '../analytics/PerformanceAnalytics';
import { useStatsActions } from '../../hooks/use-stats-actions';

export default function StatsSection() {
  const {
    analyticsTickets,
    analyticsProjectKey,
    setAnalyticsProjectKey,
    analyticsTeamMembers,
    setAnalyticsTeamMembers,
    analyticsDateStart,
    setAnalyticsDateStart,
    analyticsDateEnd,
    setAnalyticsDateEnd,
    handleFetchAnalyticsTickets,
    isAnalyticsLoading,
  } = useStatsActions();

  return (
    <div className="stats-section">
      <PerformanceAnalytics
        tickets={analyticsTickets}
        projectKey={analyticsProjectKey}
        setProjectKey={setAnalyticsProjectKey}
        teamMembers={analyticsTeamMembers}
        setTeamMembers={setAnalyticsTeamMembers}
        dateStart={analyticsDateStart}
        dateEnd={analyticsDateEnd}
        setDateStart={setAnalyticsDateStart}
        setDateEnd={setAnalyticsDateEnd}
        onFetch={handleFetchAnalyticsTickets}
        isLoading={isAnalyticsLoading}
      />
    </div>
  );
}
