import type { Feedback } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';

export interface FeedbackDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Feedback;
}

export function FeedbackDetails({
  record,
}: FeedbackDetailsProps) {
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('feedback', 'userId')} value={record.fields.userId} format="text" />
        <RecordField label={fieldLabel('feedback', 'username')} value={record.fields.username} format="text" />
        <RecordField label={fieldLabel('feedback', 'pageUrl')} value={record.fields.pageUrl} format="url" />
        <RecordField label={fieldLabel('feedback', 'email')} value={record.fields.email} format="email" />
        <RecordField label={fieldLabel('feedback', 'category')} value={record.fields.category} format="pill" />
        <RecordField label={fieldLabel('feedback', 'categoryOther')} value={record.fields.categoryOther} format="text" />
        <RecordField label={fieldLabel('feedback', 'details')} value={record.fields.details} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('feedback', 'chat_history')} value={record.fields.chat_history} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('feedback', 'status')} value={record.fields.status} format="pill" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.FEEDBACK} recordId={record.record_id} />
    </>
  );
}
