/**
 * Neue Kontaktanfrage — 2-Schritt-Wizard für manuell erfasste Anfragen (z.B. telefonisch).
 * Steps: 1) Kontaktdaten erfassen → 2) Anliegen & Kategorie angeben → Eintrag anlegen.
 * Reads: (keine — kein Vorauswahl-Schritt).
 * Writes: kontakt (createKontaktEntry).
 * Composes: IntentWizardShell.
 */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IntentWizardShell } from '@/components/blocks/IntentWizardShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { LivingAppsService } from '@/services/livingAppsService';
import { LOOKUP_OPTIONS } from '@/types/app';
import { tx } from '@/i18n';
import { IconCheck, IconSend, IconUser, IconMail, IconLink, IconMessageCircle } from '@tabler/icons-react';

const KONTAKT_CATEGORY = LOOKUP_OPTIONS['kontakt']?.['category'] ?? [];

export default function NeueKontaktanfragePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStep = Math.max(1, Math.min(2, parseInt(searchParams.get('step') ?? '1', 10)));

  const [step, setStep] = useState(initialStep);

  // Step 1 fields
  const [userId, setUserId] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [pageUrl, setPageUrl] = useState('');

  // Step 2 fields
  const [categoryKey, setCategoryKey] = useState('');
  const [categoryOther, setCategoryOther] = useState('');
  const [details, setDetails] = useState('');

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function goToStep(n: number) {
    setStep(n);
    setSearchParams({ step: String(n) }, { replace: true });
  }

  const step1Valid = userId.trim().length > 0;
  const step2Valid = categoryKey !== '' && categoryKey !== 'none';

  async function handleSubmit() {
    if (!step2Valid) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await LivingAppsService.createKontaktEntry({
        userId: userId.trim(),
        username: username.trim() || undefined,
        email: email.trim() || undefined,
        pageUrl: pageUrl.trim() || undefined,
        category: categoryKey,
        categoryOther: categoryKey === 'other' ? categoryOther.trim() || undefined : undefined,
        details: details.trim() || undefined,
        status: 'open',
      });
      setDone(true);
    } catch (e) {
      setSubmitError(tx('Fehler beim Speichern. Bitte erneut versuchen.'));
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <IntentWizardShell
        title={tx('Neue Kontaktanfrage')}
        subtitle={tx('Telefonisch oder manuell erfasste Anfrage anlegen')}
        steps={[{ label: tx('Kontaktdaten') }, { label: tx('Anliegen') }]}
        currentStep={2}
        onStepChange={goToStep}
      >
        <div className="flex flex-col items-center justify-center py-16 space-y-6 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
            <IconCheck size={32} className="text-emerald-600" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-foreground">{tx('Anfrage erfasst')}</h2>
            <p className="text-muted-foreground max-w-sm">
              {tx('Die Kontaktanfrage wurde erfolgreich gespeichert und kann nun bearbeitet werden.')}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              variant="outline"
              onClick={() => {
                setUserId('');
                setUsername('');
                setEmail('');
                setPageUrl('');
                setCategoryKey('');
                setCategoryOther('');
                setDetails('');
                setDone(false);
                setSubmitError(null);
                goToStep(1);
              }}
            >
              {tx('Weitere Anfrage erfassen')}
            </Button>
            <Button asChild>
              <a href="#/">{tx('Zurück zum Dashboard')}</a>
            </Button>
          </div>
        </div>
      </IntentWizardShell>
    );
  }

  return (
    <IntentWizardShell
      title={tx('Neue Kontaktanfrage')}
      subtitle={tx('Telefonisch oder manuell erfasste Anfrage anlegen')}
      steps={[{ label: tx('Kontaktdaten') }, { label: tx('Anliegen') }]}
      currentStep={step}
      onStepChange={goToStep}
    >
      {/* Step 1: Kontaktdaten */}
      {step === 1 && (
        <div className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-foreground">{tx('Kontaktdaten')}</h2>
            <p className="text-sm text-muted-foreground">
              {tx('Gib die Kontaktdaten der anfragenden Person ein.')}
            </p>
          </div>

          <div className="rounded-2xl border bg-card p-5 space-y-4">
            {/* userId — Pflichtfeld */}
            <div className="space-y-1.5">
              <Label htmlFor="userId" className="flex items-center gap-1.5 text-sm font-medium">
                <IconUser size={14} className="shrink-0 text-muted-foreground" />
                {tx('Bezeichner')}
                <span className="text-destructive ml-0.5">*</span>
              </Label>
              <Input
                id="userId"
                value={userId}
                onChange={e => setUserId(e.target.value)}
                placeholder={tx('z.B. tel-2026-09-01')}
              />
              <p className="text-xs text-muted-foreground">
                {tx('Interner eindeutiger Bezeichner für diese Anfrage')}
              </p>
            </div>

            {/* username */}
            <div className="space-y-1.5">
              <Label htmlFor="username" className="flex items-center gap-1.5 text-sm font-medium">
                <IconUser size={14} className="shrink-0 text-muted-foreground" />
                {tx('Name des Anfragers')}
              </Label>
              <Input
                id="username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder={tx('Vor- und Nachname')}
              />
            </div>

            {/* email */}
            <div className="space-y-1.5">
              <Label htmlFor="email" className="flex items-center gap-1.5 text-sm font-medium">
                <IconMail size={14} className="shrink-0 text-muted-foreground" />
                {tx('E-Mail-Adresse')}
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={tx('person@beispiel.de')}
              />
            </div>

            {/* pageUrl */}
            <div className="space-y-1.5">
              <Label htmlFor="pageUrl" className="flex items-center gap-1.5 text-sm font-medium">
                <IconLink size={14} className="shrink-0 text-muted-foreground" />
                {tx('Betroffene Seite')}
              </Label>
              <Input
                id="pageUrl"
                type="url"
                value={pageUrl}
                onChange={e => setPageUrl(e.target.value)}
                placeholder={tx('https://...')}
              />
              <p className="text-xs text-muted-foreground">
                {tx('Optional — welche Seite oder welcher Bereich der Anfrage betrifft')}
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              disabled={!step1Valid}
              onClick={() => goToStep(2)}
            >
              {tx('Weiter zu Anliegen & Kategorie')}
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Anliegen & Kategorie */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-foreground">{tx('Anliegen & Kategorie')}</h2>
            <p className="text-sm text-muted-foreground">
              {tx('Beschreibe das Anliegen und wähle eine passende Kategorie.')}
            </p>
          </div>

          {/* Zusammenfassung Schritt 1 */}
          {userId && (
            <div className="rounded-xl border bg-secondary/50 px-4 py-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <span className="text-muted-foreground">{tx('Bezeichner:')}</span>
              <span className="font-medium">{userId}</span>
              {username && (
                <>
                  <span className="text-muted-foreground">{tx('Name:')}</span>
                  <span className="font-medium">{username}</span>
                </>
              )}
              {email && (
                <>
                  <span className="text-muted-foreground">{tx('E-Mail:')}</span>
                  <span className="font-medium">{email}</span>
                </>
              )}
            </div>
          )}

          <div className="rounded-2xl border bg-card p-5 space-y-4">
            {/* category — Pflichtfeld */}
            <div className="space-y-1.5">
              <Label htmlFor="category" className="flex items-center gap-1.5 text-sm font-medium">
                <IconMessageCircle size={14} className="shrink-0 text-muted-foreground" />
                {tx('Kategorie')}
                <span className="text-destructive ml-0.5">*</span>
              </Label>
              <Select
                value={categoryKey || 'none'}
                onValueChange={val => setCategoryKey(val === 'none' ? '' : val)}
              >
                <SelectTrigger id="category">
                  <SelectValue placeholder={tx('Kategorie wählen …')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{tx('Kategorie wählen …')}</SelectItem>
                  {KONTAKT_CATEGORY.map(opt => (
                    <SelectItem key={opt.key} value={opt.key}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* categoryOther — nur wenn category=other */}
            {categoryKey === 'other' && (
              <div className="space-y-1.5">
                <Label htmlFor="categoryOther" className="text-sm font-medium">
                  {tx('Bitte beschreiben')}
                </Label>
                <Input
                  id="categoryOther"
                  value={categoryOther}
                  onChange={e => setCategoryOther(e.target.value)}
                  placeholder={tx('Art des Anliegens …')}
                />
              </div>
            )}

            {/* details */}
            <div className="space-y-1.5">
              <Label htmlFor="details" className="text-sm font-medium">
                {tx('Beschreibung des Anliegens')}
              </Label>
              <Textarea
                id="details"
                value={details}
                onChange={e => setDetails(e.target.value)}
                placeholder={tx('Was hat die Person gemeldet oder gefragt?')}
                rows={4}
              />
            </div>
          </div>

          {submitError && (
            <p className="text-sm text-destructive">{submitError}</p>
          )}

          <div className="flex flex-col-reverse sm:flex-row justify-between gap-3">
            <Button variant="outline" onClick={() => goToStep(1)}>
              {tx('Zurück zu Kontaktdaten')}
            </Button>
            <Button
              disabled={!step2Valid || submitting}
              onClick={handleSubmit}
            >
              <IconSend size={16} className="shrink-0 mr-2" />
              {submitting ? tx('Wird gespeichert …') : tx('Anfrage anlegen')}
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
