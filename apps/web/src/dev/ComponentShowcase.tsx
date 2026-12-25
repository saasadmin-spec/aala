import { useState } from 'react';
import { t } from '../i18n/t';
import { BigButton } from '../components/BigButton';
import { ConfirmationSheet } from '../components/ConfirmationSheet';
import { EarTag } from '../components/EarTag';
import { KpiValue } from '../components/KpiValue';
import { MIC_LABEL_KEY, MicButton, type MicState } from '../components/MicButton';
import { StageBadge } from '../components/StageBadge';
import { STAGES } from '../components/stages';
import { TaskCard } from '../components/TaskCard';
import { ThemeSwitcher } from '../components/ThemeSwitcher';

const MIC_STATES: MicState[] = ['idle', 'listening', 'processing', 'offline'];

/** Bileşen vitrini (/dev/components). Yalnızca geliştirme modunda; veri okumaz. */
export function ComponentShowcase() {
  const [mic, setMic] = useState<MicState>('idle');
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 p-gutter">
      <header className="flex flex-col gap-3">
        <h1 className="t-display">Bileşen vitrini</h1>
        <ThemeSwitcher />
      </header>

      <section data-testid="eartags" className="flex flex-col gap-4">
        <h2 className="t-title">Küpe kartı</h2>
        <div className="flex flex-wrap items-start gap-4">
          <EarTag shortTag="0312" name="Sarıkız" stage="lactating_cow" />
          <EarTag shortTag="0147" name="Benekli" stage="dry_cow" closeUp withdrawal />
          <EarTag shortTag="0455" name="Pamuk" stage="pregnant_heifer" />
        </div>
        <div className="flex flex-wrap items-start gap-3">
          {STAGES.map((s, i) => (
            <EarTag key={s} size="sm" shortTag={String(1000 + i * 111)} stage={s} />
          ))}
        </div>
      </section>

      <section data-testid="stages" className="flex flex-col gap-3">
        <h2 className="t-title">Aşama rozetleri</h2>
        <div className="flex flex-wrap gap-2">
          {STAGES.map((s) => (
            <StageBadge key={s} stage={s} />
          ))}
          <StageBadge stage="dry_cow" closeUp />
        </div>
      </section>

      <section data-testid="type" className="flex flex-col gap-2">
        <h2 className="t-title">Yazı ve rakamlar</h2>
        <p className="t-body" data-testid="turkish">
          ğ Ğ ş Ş ı İ ç Ç ö Ö ü Ü: Çiğdem ışığında öğleden sonra şu güzel süt.
        </p>
        <p className="t-num-lg" data-testid="tnum">
          1111 0000 8888
        </p>
        <p className="t-meta text-steel-text">Tarih ve ikincil bilgi</p>
      </section>

      <section className="flex flex-wrap gap-8">
        <KpiValue label="Sağmal başına süt" value="23,4" unit="L" n={8} />
        <KpiValue label="Gebe kalma oranı" value="%38" n={3} insufficient />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-title">Görev kartları</h2>
        <TaskCard day={15} monthLabel="Eki" title="Kuruya ayır" animalLabel="Sarıkız (0312)" />
        <TaskCard
          day={9}
          monthLabel="Eki"
          title="Gebelik muayenesi"
          animalLabel="Benekli (0147)"
          status="overdue"
          urgent
        />
        <TaskCard
          day={20}
          monthLabel="Eki"
          title="Sütten kesme değerlendirmesi"
          animalLabel="Pamuk (0455)"
          status="snoozed"
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-title">Düğmeler</h2>
        <div className="flex flex-wrap gap-3">
          <BigButton>Onayla</BigButton>
          <BigButton variant="secondary">Düzelt</BigButton>
          <BigButton variant="text">Ertele</BigButton>
        </div>
      </section>

      <section data-testid="mic" className="flex flex-col items-center gap-4">
        <h2 className="t-title self-start">Mikrofon</h2>
        <MicButton
          state={mic}
          level={0.6}
          onPress={() => setMic(mic === 'idle' ? 'listening' : 'idle')}
        />
        <div className="flex flex-wrap gap-2">
          {MIC_STATES.map((s) => (
            <BigButton
              key={s}
              variant={mic === s ? 'primary' : 'secondary'}
              onClick={() => setMic(s)}
            >
              {t(MIC_LABEL_KEY[s])}
            </BigButton>
          ))}
        </div>
      </section>

      <section data-testid="sheet" className="flex flex-col gap-3">
        <h2 className="t-title">Onay kartı</h2>
        <ConfirmationSheet
          rows={[
            {
              id: '1',
              shortTag: '0312',
              stage: 'lactating_cow',
              sentence: 'Sarıkız kuruya ayrıldı',
              dateLabel: 'Bugün',
            },
            {
              id: '2',
              shortTag: '0147',
              stage: 'dry_cow',
              sentence: 'Benekli tohumlandı',
              dateLabel: 'Dün',
              lowConfidence: true,
            },
          ]}
        />
      </section>
    </div>
  );
}
