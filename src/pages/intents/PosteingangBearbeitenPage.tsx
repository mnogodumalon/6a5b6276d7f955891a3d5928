/**
 * Posteingang bearbeiten — 2-Schritt-Workflow.
 * Steps: 1) Kombinierter Posteingang (Feedback + Kontakt, offen/in_progress) mit Inline-Status-Update
 *        2) Detailansicht & Status setzen für den gewählten Eintrag.
 * Reads: feedback, kontakt. Writes: updateFeedbackEntry, updateKontaktEntry.
 * Composes: IntentWizardShell, StatusBadge.
 */

import { useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IntentWizardShell } from '@/components/blocks/IntentWizardShell';
import { StatusBadge } from '@/components/blocks/StatusBadge';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService } from '@/services/livingAppsService';
import { LOOKUP_OPTIONS, lookupOption } from '@/types/app';
import type { Feedback, Kontakt } from '@/types/app';
import { tx } from '@/i18n';
import { formatDate } from '@/lib/formatters';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  IconMail,
  IconMessageCircle,
  IconArrowLeft,
  IconUser,
  IconLink,
  IconCategory,
  IconAlignLeft,
  IconPaperclip,
  IconHistory,
} from '@tabler/icons-react';

type EntryType = 'feedback' | 'kontakt';

interface InboxItem {
  id: string;
  type: EntryType;
  username?: string;
  email?: string;
  category?: string;
  details?: string;
  statusKey: string;
  statusLabel: string;
  createdAt: string;
  raw: Feedback | Kontakt;
}

function buildInbox(feedback: Feedback[], kontakt: Kontakt[]): InboxItem[] {
  const activeFeedback: InboxItem[] = feedback
    .filter(f => f.fields.status?.key === 'open' || f.fields.status?.key === 'in_progress')
    .map(f => ({
      id: f.record_id,
      type: 'feedback' as EntryType,
      username: f.fields.username,
      email: f.fields.email,
      category: f.fields.category?.label,
      details: f.fields.details,
      statusKey: f.fields.status?.key ?? 'open',
      statusLabel: f.fields.status?.label ?? tx('Offen'),
      createdAt: f.created_at,
      raw: f,
    }));

  const activeKontakt: InboxItem[] = kontakt
    .filter(k => k.fields.status?.key === 'open' || k.fields.status?.key === 'in_progress')
    .map(k => ({
      id: k.record_id,
      type: 'kontakt' as EntryType,
      username: k.fields.username,
      email: k.fields.email,
      category: k.fields.category?.label,
      details: k.fields.details,
      statusKey: k.fields.status?.key ?? 'open',
      statusLabel: k.fields.status?.label ?? tx('Offen'),
      createdAt: k.created_at,
      raw: k,
    }));

  return [...activeFeedback, ...activeKontakt].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export default function PosteingangBearbeitenPage() {
  const [searchParams] = useSearchParams();
  const initialStep = Number(searchParams.get('step') ?? '1') || 1;

  const { feedback, kontakt, loading, error, fetchAll } = useDashboardData();

  const [step, setStep] = useState(initialStep);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<EntryType | null>(null);

  // Inline status update state per item (optimistic)
  const [localStatuses, setLocalStatuses] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Detail step state
  const [detailStatus, setDetailStatus] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const inboxItems = buildInbox(feedback, kontakt);

  // Derive status options inside component body (locale-aware)
  const feedbackStatusOptions = LOOKUP_OPTIONS['feedback']?.['status'] ?? [];
  const kontaktStatusOptions = LOOKUP_OPTIONS['kontakt']?.['status'] ?? [];

  const getStatusOptions = useCallback(
    (type: EntryType) => (type === 'feedback' ? feedbackStatusOptions : kontaktStatusOptions),
    [feedbackStatusOptions, kontaktStatusOptions]
  );

  const handleInlineStatusChange = async (item: InboxItem, newStatusKey: string) => {
    setUpdatingId(item.id);
    const prev = localStatuses[item.id] ?? item.statusKey;
    setLocalStatuses(s => ({ ...s, [item.id]: newStatusKey }));
    try {
      if (item.type === 'feedback') {
        await LivingAppsService.updateFeedbackEntry(item.id, { status: newStatusKey });
      } else {
        await LivingAppsService.updateKontaktEntry(item.id, { status: newStatusKey });
      }
      await fetchAll();
    } catch {
      setLocalStatuses(s => ({ ...s, [item.id]: prev }));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSelectItem = (item: InboxItem) => {
    setSelectedId(item.id);
    setSelectedType(item.type);
    const currentStatus = localStatuses[item.id] ?? item.statusKey;
    setDetailStatus(currentStatus);
    setStep(2);
  };

  const handleDetailSave = async () => {
    if (!selectedId || !selectedType || !detailStatus) return;
    setSaving(true);
    const prev = localStatuses[selectedId] ?? '';
    setLocalStatuses(s => ({ ...s, [selectedId]: detailStatus }));
    try {
      if (selectedType === 'feedback') {
        await LivingAppsService.updateFeedbackEntry(selectedId, { status: detailStatus });
      } else {
        await LivingAppsService.updateKontaktEntry(selectedId, { status: detailStatus });
      }
      await fetchAll();
      setStep(1);
    } catch {
      setLocalStatuses(s => ({ ...s, [selectedId]: prev }));
    } finally {
      setSaving(false);
    }
  };

  // Find the selected raw record for detail view
  const selectedRaw =
    selectedId && selectedType === 'feedback'
      ? (feedback.find(f => f.record_id === selectedId) as Feedback | undefined)
      : selectedId && selectedType === 'kontakt'
      ? (kontakt.find(k => k.record_id === selectedId) as Kontakt | undefined)
      : undefined;

  return (
    <IntentWizardShell
      title={tx('Posteingang bearbeiten')}
      subtitle={tx('Feedback und Kontaktanfragen priorisieren und bearbeiten')}
      steps={[{ label: tx('Posteingang') }, { label: tx('Details & Status') }]}
      currentStep={step}
      onStepChange={setStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ── Step 1: Combined Inbox ── */}
      {step === 1 && (
        <div className="space-y-3">
          {inboxItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
              <IconMail size={48} className="text-muted-foreground" />
              <p className="text-lg font-medium">{tx('Posteingang leer')}</p>
              <p className="text-sm text-muted-foreground">
                {tx('Alle Einträge sind abgeschlossen oder es gibt noch keine.')}
              </p>
              <a href="#/" className="text-sm text-primary underline">
                {tx('Zum Dashboard')}
              </a>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground px-1">
                {tx(tx`${inboxItems.length} offene Einträge`)}
              </p>
              {inboxItems.map(item => {
                const effectiveStatus = localStatuses[item.id] ?? item.statusKey;
                const statusOpts = getStatusOptions(item.type);
                return (
                  <div
                    key={`${item.type}:${item.id}`}
                    className="rounded-2xl border bg-card shadow-sm p-4 space-y-3"
                  >
                    {/* Header row */}
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="shrink-0 mt-0.5">
                        {item.type === 'feedback' ? (
                          <IconMessageCircle size={20} className="text-primary" />
                        ) : (
                          <IconMail size={20} className="text-primary" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium truncate">
                            {item.username ?? item.email ?? tx('Unbekannt')}
                          </span>
                          <Badge variant="outline" className="text-xs shrink-0">
                            {item.type === 'feedback' ? tx('Feedback') : tx('Kontakt')}
                          </Badge>
                          {item.category && (
                            <Badge variant="secondary" className="text-xs shrink-0">
                              {item.category}
                            </Badge>
                          )}
                        </div>
                        {item.email && item.username && (
                          <p className="text-xs text-muted-foreground truncate">{item.email}</p>
                        )}
                        {item.details && (
                          <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                            {item.details}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          {formatDate(item.createdAt)}
                        </p>
                      </div>
                    </div>

                    {/* Action row */}
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Inline status select */}
                      <div className="flex-1 min-w-[160px]">
                        <Select
                          value={effectiveStatus}
                          onValueChange={key => handleInlineStatusChange(item, key)}
                          disabled={updatingId === item.id}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {statusOpts.map(opt => (
                              <SelectItem key={opt.key} value={opt.key}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="shrink-0"
                        onClick={() => handleSelectItem(item)}
                      >
                        {tx('Details anzeigen')}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      {/* ── Step 2: Detail & Status ── */}
      {step === 2 && (
        <>
          {selectedRaw && selectedType ? (
            <div className="space-y-4">
              {/* Back button */}
              <button
                onClick={() => setStep(1)}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <IconArrowLeft size={16} className="shrink-0" />
                {tx('Zurück zur Liste')}
              </button>

              {/* Detail card */}
              <div className="rounded-2xl border bg-card shadow-sm p-5 space-y-4">
                {/* Type + current status */}
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">
                    {selectedType === 'feedback' ? tx('Feedback') : tx('Kontakt')}
                  </Badge>
                  <StatusBadge
                    statusKey={localStatuses[selectedRaw.record_id] ?? selectedRaw.fields.status?.key}
                    label={
                      getStatusOptions(selectedType).find(
                        o => o.key === (localStatuses[selectedRaw.record_id] ?? selectedRaw.fields.status?.key)
                      )?.label ?? selectedRaw.fields.status?.label
                    }
                  />
                </div>

                {/* Fields */}
                <div className="space-y-3">
                  {/* Username */}
                  {selectedRaw.fields.username && (
                    <div className="flex gap-2 min-w-0">
                      <IconUser size={16} className="shrink-0 mt-0.5 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{tx('Name')}</p>
                        <p className="text-sm font-medium truncate">{selectedRaw.fields.username}</p>
                      </div>
                    </div>
                  )}

                  {/* Email */}
                  {selectedRaw.fields.email && (
                    <div className="flex gap-2 min-w-0">
                      <IconMail size={16} className="shrink-0 mt-0.5 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{tx('E-Mail')}</p>
                        <p className="text-sm truncate">{selectedRaw.fields.email}</p>
                      </div>
                    </div>
                  )}

                  {/* Page URL */}
                  {selectedRaw.fields.pageUrl && (
                    <div className="flex gap-2 min-w-0">
                      <IconLink size={16} className="shrink-0 mt-0.5 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{tx('Seite')}</p>
                        <p className="text-sm truncate text-primary">{selectedRaw.fields.pageUrl}</p>
                      </div>
                    </div>
                  )}

                  {/* Category */}
                  {selectedRaw.fields.category && (
                    <div className="flex gap-2 min-w-0">
                      <IconCategory size={16} className="shrink-0 mt-0.5 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{tx('Kategorie')}</p>
                        <p className="text-sm">{selectedRaw.fields.category.label}</p>
                        {selectedRaw.fields.categoryOther && (
                          <p className="text-xs text-muted-foreground">{selectedRaw.fields.categoryOther}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Details */}
                  {selectedRaw.fields.details && (
                    <div className="flex gap-2 min-w-0">
                      <IconAlignLeft size={16} className="shrink-0 mt-0.5 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{tx('Nachricht')}</p>
                        <p className="text-sm whitespace-pre-wrap">{selectedRaw.fields.details}</p>
                      </div>
                    </div>
                  )}

                  {/* Chat history — Feedback only */}
                  {selectedType === 'feedback' && (selectedRaw as Feedback).fields.chat_history && (
                    <div className="flex gap-2 min-w-0">
                      <IconHistory size={16} className="shrink-0 mt-0.5 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{tx('Chat-Verlauf')}</p>
                        <p className="text-sm whitespace-pre-wrap line-clamp-6 text-muted-foreground">
                          {(selectedRaw as Feedback).fields.chat_history}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Attachments — Kontakt only */}
                  {selectedType === 'kontakt' && (
                    <>
                      {[(selectedRaw as Kontakt).fields.attachment_1, (selectedRaw as Kontakt).fields.attachment_2, (selectedRaw as Kontakt).fields.attachment_3]
                        .filter(Boolean)
                        .map((att, i) => (
                          <div key={i} className="flex gap-2 min-w-0">
                            <IconPaperclip size={16} className="shrink-0 mt-0.5 text-muted-foreground" />
                            <div className="min-w-0">
                              <p className="text-xs text-muted-foreground">
                                {tx('Anhang')} {i + 1}
                              </p>
                              <p className="text-sm truncate text-primary">{att}</p>
                            </div>
                          </div>
                        ))}
                    </>
                  )}

                  {/* Created at */}
                  <p className="text-xs text-muted-foreground">
                    {tx('Erstellt:')} {formatDate(selectedRaw.created_at)}
                  </p>
                </div>
              </div>

              {/* Status update form */}
              <div className="rounded-2xl border bg-card shadow-sm p-5 space-y-3">
                <p className="text-sm font-semibold">{tx('Status aktualisieren')}</p>
                <Select value={detailStatus} onValueChange={setDetailStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder={tx('Status wählen')} />
                  </SelectTrigger>
                  <SelectContent>
                    {getStatusOptions(selectedType).map(opt => (
                      <SelectItem key={opt.key} value={opt.key}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  className="w-full"
                  disabled={!detailStatus || saving}
                  onClick={handleDetailSave}
                >
                  {saving ? tx('Wird gespeichert…') : tx('Status speichern & zurück')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 space-y-3">
              <p className="text-sm text-muted-foreground">
                {tx('Dieser Schritt braucht einen ausgewählten Eintrag aus Schritt 1.')}
              </p>
              <Button variant="outline" onClick={() => setStep(1)}>
                {tx('Zum Posteingang')}
              </Button>
            </div>
          )}
        </>
      )}
    </IntentWizardShell>
  );
}
