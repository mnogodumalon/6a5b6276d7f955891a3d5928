/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'feedback'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.feedback.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.feedback.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.feedback.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.feedback              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   feedback: userId, username, pageUrl, email, category, categoryOther, details, chat_history, …
 *   kontakt: userId, username, pageUrl, email, category, categoryOther, details, attachment_1, …
 */
import { useState, type ReactNode } from 'react';
import type { Feedback, Kontakt } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { FeedbackDialog, type FeedbackDialogDefaults } from '@/components/dialogs/FeedbackDialog';
import { FeedbackDetails } from '@/components/details/FeedbackDetails';
import { KontaktDialog, type KontaktDialogDefaults } from '@/components/dialogs/KontaktDialog';
import { KontaktDetails } from '@/components/details/KontaktDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'feedback'; record: Feedback }
  | { type: 'kontakt'; record: Kontakt };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  feedback: EntityCrudApi<Feedback, FeedbackDialogDefaults>;
  kontakt: EntityCrudApi<Kontakt, KontaktDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { feedback: Feedback[]; kontakt: Kontakt[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  const [feedbackDialog, setFeedbackDialog] = useState<{ defaults?: FeedbackDialogDefaults; editing?: Feedback } | null>(null);
  const [kontaktDialog, setKontaktDialog] = useState<{ defaults?: KontaktDialogDefaults; editing?: Kontakt } | null>(null);

  function detailFeedback(record: Feedback, push = false) {
    const item: OverlayItem = { type: 'feedback', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitFeedback(fields: Feedback['fields']) {
    const editing = feedbackDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setFeedback(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateFeedbackEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('feedback')} — ${t('crud_updated')}`, async () => {
        data.setFeedback(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateFeedbackEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
    } else {
      await LivingAppsService.createFeedbackEntry(fields);
      undoToast(`${appLabel('feedback')} — ${t('crud_created')}`);
      data.fetchAll();
    }
  }

  function detailKontakt(record: Kontakt, push = false) {
    const item: OverlayItem = { type: 'kontakt', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitKontakt(fields: Kontakt['fields']) {
    const editing = kontaktDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setKontakt(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateKontaktEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('kontakt')} — ${t('crud_updated')}`, async () => {
        data.setKontakt(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateKontaktEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
    } else {
      await LivingAppsService.createKontaktEntry(fields);
      undoToast(`${appLabel('kontakt')} — ${t('crud_created')}`);
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <FeedbackDialog
        open={feedbackDialog !== null}
        onClose={() => setFeedbackDialog(null)}
        onSubmit={submitFeedback}
        defaultValues={feedbackDialog?.defaults}
        recordId={feedbackDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Feedback']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Feedback']}
      />
      <KontaktDialog
        open={kontaktDialog !== null}
        onClose={() => setKontaktDialog(null)}
        onSubmit={submitKontakt}
        defaultValues={kontaktDialog?.defaults}
        recordId={kontaktDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Kontakt']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Kontakt']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'feedback') {
            return (
              <>
                <RecordHeader title={top.record.fields.userId ?? appLabel('feedback')} subtitle={undefined} />
                <FeedbackDetails
                  record={top.record}
                />
              </>
            );
          }
          if (top.type === 'kontakt') {
            return (
              <>
                <RecordHeader title={top.record.fields.userId ?? appLabel('kontakt')} subtitle={undefined} />
                <KontaktDetails
                  record={top.record}
                />
              </>
            );
          }
          return null;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'feedback') setFeedbackDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'kontakt') setKontaktDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    feedback: {
      openCreate: (defaults?: FeedbackDialogDefaults) => setFeedbackDialog({ defaults }),
      openEdit: (record: Feedback) => setFeedbackDialog({ editing: record, defaults: record.fields }),
      openDetail: (record: Feedback) => detailFeedback(record, false),
    },
    kontakt: {
      openCreate: (defaults?: KontaktDialogDefaults) => setKontaktDialog({ defaults }),
      openEdit: (record: Kontakt) => setKontaktDialog({ editing: record, defaults: record.fields }),
      openDetail: (record: Kontakt) => detailKontakt(record, false),
    },
    enriched: { feedback: data.feedback, kontakt: data.kontakt },
  };
}
