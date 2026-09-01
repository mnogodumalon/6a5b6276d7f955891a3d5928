import type { Kontakt } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { MediaThumbnail } from '@/components/widgets/MediaViewer';

export interface KontaktDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Kontakt;
}

export function KontaktDetails({
  record,
}: KontaktDetailsProps) {
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('kontakt', 'userId')} value={record.fields.userId} format="text" />
        <RecordField label={fieldLabel('kontakt', 'username')} value={record.fields.username} format="text" />
        <RecordField label={fieldLabel('kontakt', 'pageUrl')} value={record.fields.pageUrl} format="url" />
        <RecordField label={fieldLabel('kontakt', 'email')} value={record.fields.email} format="email" />
        <RecordField label={fieldLabel('kontakt', 'category')} value={record.fields.category} format="pill" />
        <RecordField label={fieldLabel('kontakt', 'categoryOther')} value={record.fields.categoryOther} format="text" />
        <RecordField label={fieldLabel('kontakt', 'details')} value={record.fields.details} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('kontakt', 'attachment_1')} className="md:col-span-2">
          {record.fields.attachment_1 ? (
            <MediaThumbnail src={record.fields.attachment_1 as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
        <RecordField label={fieldLabel('kontakt', 'attachment_2')} className="md:col-span-2">
          {record.fields.attachment_2 ? (
            <MediaThumbnail src={record.fields.attachment_2 as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
        <RecordField label={fieldLabel('kontakt', 'attachment_3')} className="md:col-span-2">
          {record.fields.attachment_3 ? (
            <MediaThumbnail src={record.fields.attachment_3 as string} fit="contain" className="max-h-64 w-full rounded-lg" />
          ) : '—'}
        </RecordField>
        <RecordField label={fieldLabel('kontakt', 'status')} value={record.fields.status} format="pill" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.KONTAKT} recordId={record.record_id} />
    </>
  );
}
