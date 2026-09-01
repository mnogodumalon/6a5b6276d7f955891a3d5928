import { useMemo, useState } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { LOOKUP_OPTIONS, lookupOption } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { DashboardSkeleton, DashboardError } from '@/components/DashboardStates';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { KanbanWidget, type KanbanCard, type KanbanColumn, type KanbanTone } from '@/components/widgets/KanbanWidget';
import { ChartWidget, ChartSkeleton, type ChartRow } from '@/components/widgets/ChartWidget';
import { tx, appLabel } from '@/i18n';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { formatDate } from '@/lib/formatters';
import {
  IconMessageCircle,
  IconAddressBook,
  IconAlertCircle,
  IconCircleCheck,
  IconLoader,
} from '@tabler/icons-react';

// Combined card type for the board
type BoardCard = KanbanCard & { entityType: 'feedback' | 'kontakt'; entityId: string };

function toneForStatus(status: string | undefined): KanbanTone {
  if (status === 'done') return 'success';
  if (status === 'in_progress') return 'primary';
  return 'warning';
}

export default function DashboardOverview() {
  const data = useDashboardData();
  const { feedback, setFeedback, kontakt, setKontakt, loading, error, fetchAll } = data;

  const clock = useClock();

  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type === 'feedback') {
        const rec = feedback.find(r => r.record_id === top.record.record_id);
        const statusKey = lookupKey(rec?.fields.status);
        if (statusKey === 'open') {
          return { label: tx('In Bearbeitung setzen'), onClick: () => void advanceFeedback(top.record.record_id, 'in_progress') };
        }
        if (statusKey === 'in_progress') {
          return { label: tx('Abschließen'), onClick: () => void advanceFeedback(top.record.record_id, 'done') };
        }
      }
      if (top.type === 'kontakt') {
        const rec = kontakt.find(r => r.record_id === top.record.record_id);
        const statusKey = lookupKey(rec?.fields.status);
        if (statusKey === 'open') {
          return { label: tx('In Bearbeitung setzen'), onClick: () => void advanceKontakt(top.record.record_id, 'in_progress') };
        }
        if (statusKey === 'in_progress') {
          return { label: tx('Abschließen'), onClick: () => void advanceKontakt(top.record.record_id, 'done') };
        }
      }
      return undefined;
    },
  });

  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  // Shared advance helpers
  async function advanceFeedback(id: string, nextStatus: string) {
    const prev = feedback.find(r => r.record_id === id);
    if (!prev) return;
    const optimistic = lookupOption('feedback', 'status', nextStatus);
    setFeedback(f => f.map(r => r.record_id === id ? { ...r, fields: { ...r.fields, status: optimistic } } : r));
    try {
      await LivingAppsService.updateFeedbackEntry(id, { status: nextStatus });
      undoToast(tx`Feedback — ${nextStatus === 'done' ? tx('Abgeschlossen') : tx('In Bearbeitung')}`, () => {
        setFeedback(f => f.map(r => r.record_id === id ? { ...r, fields: { ...r.fields, status: prev.fields.status } } : r));
        void LivingAppsService.updateFeedbackEntry(id, { status: lookupKey(prev.fields.status) ?? 'open' });
      });
    } catch {
      void fetchAll();
    }
  }

  async function advanceKontakt(id: string, nextStatus: string) {
    const prev = kontakt.find(r => r.record_id === id);
    if (!prev) return;
    const optimistic = lookupOption('kontakt', 'status', nextStatus);
    setKontakt(k => k.map(r => r.record_id === id ? { ...r, fields: { ...r.fields, status: optimistic } } : r));
    try {
      await LivingAppsService.updateKontaktEntry(id, { status: nextStatus });
      undoToast(tx`Kontakt — ${nextStatus === 'done' ? tx('Abgeschlossen') : tx('In Bearbeitung')}`, () => {
        setKontakt(k => k.map(r => r.record_id === id ? { ...r, fields: { ...r.fields, status: prev.fields.status } } : r));
        void LivingAppsService.updateKontaktEntry(id, { status: lookupKey(prev.fields.status) ?? 'open' });
      });
    } catch {
      void fetchAll();
    }
  }

  // ─── Every hook goes ABOVE this line ───
  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;
  // ─── Below this line: plain derivations only ───

  // KPI counts
  const totalFeedback = feedback.length;
  const totalKontakt = kontakt.length;
  const openFeedback = feedback.filter(r => lookupKey(r.fields.status) === 'open' || !r.fields.status).length;
  const openKontakt = kontakt.filter(r => lookupKey(r.fields.status) === 'open' || !r.fields.status).length;
  const openTotal = openFeedback + openKontakt;
  const inProgressTotal = feedback.filter(r => lookupKey(r.fields.status) === 'in_progress').length +
    kontakt.filter(r => lookupKey(r.fields.status) === 'in_progress').length;
  const doneTotal = feedback.filter(r => lookupKey(r.fields.status) === 'done').length +
    kontakt.filter(r => lookupKey(r.fields.status) === 'done').length;

  // Kanban columns from schema (same status options for both)
  const STATUS_COLUMNS = (LOOKUP_OPTIONS['feedback']?.['status'] ?? []).map(o => ({ key: o.key, label: o.label })) satisfies KanbanColumn[];

  // Combined board cards
  const feedbackCards: BoardCard[] = feedback.map(r => {
    const status = lookupKey(r.fields.status) ?? 'open';
    const visible = !statusFilter || status === statusFilter;
    return {
      id: `feedback:${r.record_id}`,
      entityType: 'feedback' as const,
      entityId: r.record_id,
      column: status,
      title: r.fields.username ?? r.fields.email ?? r.fields.userId ?? tx('Anonym'),
      subtitle: r.fields.category?.label,
      tone: toneForStatus(status),
      ...(visible ? {} : { tone: 'default' as KanbanTone }),
    };
  });

  const kontaktCards: BoardCard[] = kontakt.map(r => {
    const status = lookupKey(r.fields.status) ?? 'open';
    const visible = !statusFilter || status === statusFilter;
    return {
      id: `kontakt:${r.record_id}`,
      entityType: 'kontakt' as const,
      entityId: r.record_id,
      column: status,
      title: r.fields.username ?? r.fields.email ?? r.fields.userId ?? tx('Anonym'),
      subtitle: r.fields.category?.label,
      tone: toneForStatus(status),
      ...(visible ? {} : { tone: 'default' as KanbanTone }),
    };
  });

  const allCards: BoardCard[] = [...feedbackCards, ...kontaktCards].sort((a, b) => {
    // open first, then in_progress, then done
    const order = { open: 0, in_progress: 1, done: 2 };
    return (order[a.column as keyof typeof order] ?? 1) - (order[b.column as keyof typeof order] ?? 1);
  });

  // Move card handler
  const moveCard = async (cardId: string, newColumn: string): Promise<void | string> => {
    const [type, id] = cardId.split(':');
    if (!id) return;
    if (type === 'feedback') {
      const prev = feedback.find(r => r.record_id === id);
      if (!prev) return;
      setFeedback(f => f.map(r => r.record_id === id ? { ...r, fields: { ...r.fields, status: lookupOption('feedback', 'status', newColumn) } } : r));
      try {
        await LivingAppsService.updateFeedbackEntry(id, { status: newColumn });
        undoToast(tx`Feedback — ${(LOOKUP_OPTIONS['feedback']?.['status'] ?? []).find(o => o.key === newColumn)?.label ?? newColumn}`, () => {
          setFeedback(f => f.map(r => r.record_id === id ? { ...r, fields: { ...r.fields, status: prev.fields.status } } : r));
          void LivingAppsService.updateFeedbackEntry(id, { status: lookupKey(prev.fields.status) ?? 'open' });
        });
      } catch {
        void fetchAll();
      }
    } else if (type === 'kontakt') {
      const prev = kontakt.find(r => r.record_id === id);
      if (!prev) return;
      setKontakt(k => k.map(r => r.record_id === id ? { ...r, fields: { ...r.fields, status: lookupOption('kontakt', 'status', newColumn) } } : r));
      try {
        await LivingAppsService.updateKontaktEntry(id, { status: newColumn });
        undoToast(tx`Kontakt — ${(LOOKUP_OPTIONS['kontakt']?.['status'] ?? []).find(o => o.key === newColumn)?.label ?? newColumn}`, () => {
          setKontakt(k => k.map(r => r.record_id === id ? { ...r, fields: { ...r.fields, status: prev.fields.status } } : r));
          void LivingAppsService.updateKontaktEntry(id, { status: lookupKey(prev.fields.status) ?? 'open' });
        });
      } catch {
        void fetchAll();
      }
    }
  };

  // Open items for WorkList (sorted by recency, oldest first — need attention)
  const openItems = [...feedback.filter(r => lookupKey(r.fields.status) === 'open' || !r.fields.status)
    .map(r => ({ ...r, _type: 'feedback' as const })),
  ...kontakt.filter(r => lookupKey(r.fields.status) === 'open' || !r.fields.status)
    .map(r => ({ ...r, _type: 'kontakt' as const }))]
    .sort((a, b) => (a.createdat ?? '').localeCompare(b.createdat ?? ''))
    .slice(0, 8);

  // Context line
  const freshNames = [...feedback.filter(r => lookupKey(r.fields.status) === 'open'), ...kontakt.filter(r => lookupKey(r.fields.status) === 'open')]
    .slice(0, 3)
    .map(r => r.fields.username ?? r.fields.email ?? '');
  const contextLine = openTotal > 0
    ? tx`${namen(freshNames)} warte${openTotal === 1 ? tx('t') : tx('n')} auf Antwort.`
    : tx('Alles bearbeitet — großartig!');

  // Chart rows for category distribution (feedback)
  const feedbackChartRows: ChartRow<{ category?: string }>[] = feedback.map(r => ({
    id: `feedback:${r.record_id}`,
    data: { category: r.fields.category?.label },
  }));

  const kontaktChartRows: ChartRow<{ category?: string }>[] = kontakt.map(r => ({
    id: `kontakt:${r.record_id}`,
    data: { category: r.fields.category?.label },
  }));

  const allChartRows = [...feedbackChartRows, ...kontaktChartRows];

  const isEmpty = totalFeedback === 0 && totalKontakt === 0;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {gruss(clock)}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{contextLine}</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            onClick={() => crud.feedback.openCreate({ status: 'open' })}
          >
            <IconMessageCircle size={15} className="shrink-0" />
            {tx('Feedback')}
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            onClick={() => crud.kontakt.openCreate({ status: 'open' })}
          >
            <IconAddressBook size={15} className="shrink-0" />
            {tx('Kontaktanfrage')}
          </button>
        </div>
      </div>

      {isEmpty ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 rounded-xl border border-dashed bg-muted/30">
          <IconMessageCircle size={48} className="text-muted-foreground" stroke={1.5} />
          <div className="text-center">
            <p className="font-medium text-foreground">{tx('Noch keine Einträge')}</p>
            <p className="text-sm text-muted-foreground mt-1">{tx('Erstelle dein erstes Feedback oder deine erste Kontaktanfrage.')}</p>
          </div>
          <button
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            onClick={() => crud.feedback.openCreate({ status: 'open' })}
          >
            {tx('Erstes Feedback aufnehmen')}
          </button>
        </div>
      ) : (
        <DashboardGrid
          variant="wide"
          kpis={
            <StatStrip>
              <StatStripItem
                title={appLabel('feedback')}
                value={totalFeedback}
                icon={<IconMessageCircle size={16} className="shrink-0" />}
              />
              <StatStripItem
                title={appLabel('kontakt')}
                value={totalKontakt}
                icon={<IconAddressBook size={16} className="shrink-0" />}
              />
              <StatStripItem
                title={tx('Offen')}
                value={openTotal}
                icon={<IconAlertCircle size={16} className="shrink-0" />}
                tone={openTotal > 0 ? 'warning' : 'default'}
                onClick={() => setStatusFilter(f => f === 'open' ? null : 'open')}
                active={statusFilter === 'open'}
              />
              <StatStripItem
                title={tx('In Bearbeitung')}
                value={inProgressTotal}
                icon={<IconLoader size={16} className="shrink-0" />}
                tone={inProgressTotal > 0 ? 'primary' : 'default'}
                onClick={() => setStatusFilter(f => f === 'in_progress' ? null : 'in_progress')}
                active={statusFilter === 'in_progress'}
              />
              <StatStripItem
                title={tx('Abgeschlossen')}
                value={doneTotal}
                icon={<IconCircleCheck size={16} className="shrink-0" />}
                tone={doneTotal > 0 ? 'success' : 'default'}
                onClick={() => setStatusFilter(f => f === 'done' ? null : 'done')}
                active={statusFilter === 'done'}
              />
            </StatStrip>
          }
          primary={
            <KanbanWidget
              cards={allCards}
              columns={STATUS_COLUMNS}
              defaultCollapsed={['done']}
              onCardClick={card => {
                const [type, id] = card.id.split(':');
                if (type === 'feedback') {
                  const rec = feedback.find(r => r.record_id === id);
                  if (rec) crud.feedback.openDetail(rec);
                } else if (type === 'kontakt') {
                  const rec = kontakt.find(r => r.record_id === id);
                  if (rec) crud.kontakt.openDetail(rec);
                }
              }}
              onCardMove={moveCard}
              onAddCard={column => {
                if (column === 'open' || column === 'in_progress' || column === 'done') {
                  crud.feedback.openCreate({ status: column });
                }
              }}
            >
              {statusFilter && (
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{tx('Filtert nach:')} <b>{STATUS_COLUMNS.find(c => c.key === statusFilter)?.label}</b></span>
                  <button
                    className="text-xs text-primary hover:underline"
                    onClick={() => setStatusFilter(null)}
                  >
                    {tx('Zurücksetzen')}
                  </button>
                </div>
              )}
            </KanbanWidget>
          }
          aside={
            <>
              <WorkList
                title={tx('Offen & wartend')}
                items={openItems.map(r => ({
                  id: r.record_id,
                  title: r.fields.username ?? r.fields.email ?? r.fields.userId ?? tx('Anonym'),
                  secondLine: (
                    <span className="flex items-center gap-1.5 text-xs">
                      {r._type === 'feedback'
                        ? <span className="font-medium text-amber-600">{appLabel('feedback')}</span>
                        : <span className="font-medium text-blue-600">{appLabel('kontakt')}</span>}
                      {r.fields.category?.label && (
                        <span className="text-muted-foreground">· {r.fields.category.label}</span>
                      )}
                      <span className="text-muted-foreground">· {formatDate(r.createdat)}</span>
                    </span>
                  ),
                  action: {
                    label: tx('Bearbeiten'),
                    onClick: () => {
                      if (r._type === 'feedback') void advanceFeedback(r.record_id, 'in_progress');
                      else void advanceKontakt(r.record_id, 'in_progress');
                    },
                  },
                }))}
                onItemClick={id => {
                  const item = openItems.find(r => r.record_id === id);
                  if (!item) return;
                  if (item._type === 'feedback') {
                    const rec = feedback.find(r => r.record_id === id);
                    if (rec) crud.feedback.openDetail(rec);
                  } else {
                    const rec = kontakt.find(r => r.record_id === id);
                    if (rec) crud.kontakt.openDetail(rec);
                  }
                }}
                empty={{
                  text: tx('Alle Anfragen bearbeitet — keine offenen Einträge.'),
                  action: { label: tx('Neues Feedback'), onClick: () => crud.feedback.openCreate({ status: 'open' }) },
                }}
              />
              <ChartWidget
                title={tx('Kategorien')}
                rows={allChartRows}
                dimension={{ kind: 'category', accessor: r => r.data.category ?? null }}
              />
            </>
          }
        />
      )}

      {crud.surfaces}
    </div>
  );
}
