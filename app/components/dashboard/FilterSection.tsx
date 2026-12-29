import { useCallback, type FormEvent } from 'react';
import FilterModal from './FilterModal';
import FormField from '../common/FormField';
import MemberChipList from './MemberChipList';
import JqlPreview from './JqlPreview';
import DateRangePicker from '../common/DateRangePicker';
import { useSettingsStore } from '../../stores/settings-store';
import { useFilterActions } from '../../hooks/use-filter-actions';

interface SettingsStoreSlice {
  registeredMembers: string[];
}

const FILTER_MODAL_ID = 'ticket-filter-modal';

function summarizeMembers(members: string[]): string {
  if (members.length === 0) return '전체 팀원';
  if (members.length === 1) return members[0];
  return `${members[0]} 외 ${members.length - 1}명`;
}

export default function FilterSection() {
  const registeredMembers = useSettingsStore((s) => (s as SettingsStoreSlice).registeredMembers);
  const {
    projectKey, setProjectKey,
    teamMembers, setTeamMembers,
    dateStart, setDateStart,
    dateEnd, setDateEnd,
    isFilterOpen, setFilterOpen,
    isLoading,
    activeChipsList,
    handleFetchTickets,
    handleToggleMemberChip,
    getJql,
    handleCopyJql,
  } = useFilterActions();

  const closeModal = useCallback(() => setFilterOpen(false), [setFilterOpen]);

  const handleSubmit = (e: FormEvent) => {
    closeModal();
    handleFetchTickets(e);
  };

  const memberSummary = summarizeMembers(activeChipsList);
  const dateSummary = dateStart || dateEnd ? `${dateStart} ~ ${dateEnd}` : '전체 기간';

  return (
    <div className="filter-bar">
      <button
        type="button"
        className="filter-trigger"
        onClick={() => setFilterOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={isFilterOpen}
        title="티켓 필터 조건 설정"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" className="filter-trigger__icon" aria-hidden="true">
          <path d="M3 5h18l-7 8.5V20l-4-2v-4.5L3 5z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="filter-trigger__label">티켓 필터</span>
        <span className="filter-trigger__value">{projectKey || '전체 프로젝트'}</span>
        <span className="filter-trigger__value">{memberSummary}</span>
        <span className="filter-trigger__value">{dateSummary}</span>
        {isLoading && <span className="filter-trigger__loading" role="status">불러오는 중...</span>}
      </button>

      {isFilterOpen && (
        <FilterModal id={FILTER_MODAL_ID} title="티켓 필터 조건 설정" onClose={closeModal}>
          <form onSubmit={handleSubmit} className="filter-grid filter-grid--padded">
            <FormField
              variant="form"
              id="project-key"
              label="프로젝트 키"
              placeholder="예: PROJ, DEVEL"
              value={projectKey}
              onChange={(e) => {
                setProjectKey(e.target.value);
                localStorage.setItem('workflow_project_key', e.target.value.trim());
              }}
            />
            <FormField
              variant="form"
              id="team-members"
              label="대상 팀원 (이름/ID)"
              placeholder="쉼표(,)로 구분 (예: 김철수, 이영희)"
              value={teamMembers}
              groupClassName="team-input-group"
              onChange={(e) => {
                setTeamMembers(e.target.value);
                localStorage.setItem('workflow_filter_members', e.target.value);
              }}
            >
              <MemberChipList
                members={registeredMembers}
                activeMembers={activeChipsList}
                onToggle={handleToggleMemberChip}
              />
            </FormField>
            <DateRangePicker
              label="조회 기간 설정"
              dateStart={dateStart}
              dateEnd={dateEnd}
              onChange={(start, end) => {
                setDateStart(start);
                setDateEnd(end);
              }}
            />
            <div className="form-actions">
              <button type="submit" disabled={isLoading} className="btn btn-primary">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" className="btn-icon">
                  <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {isLoading ? '불러오는 중...' : '티켓 가져오기'}
              </button>
            </div>
          </form>
          <JqlPreview query={getJql()} onCopy={handleCopyJql} />
        </FilterModal>
      )}
    </div>
  );
}
