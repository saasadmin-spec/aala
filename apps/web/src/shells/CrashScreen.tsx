import { Component, type ReactNode } from 'react';
import { BigButton } from '../components/BigButton';
import { t } from '../i18n/t';

/** Çizim hatasında ekran boş kalmasın: ne olduğunu söyler, yenileme düğmesi verir. */
export class CrashScreen extends Component<{ children: ReactNode }, { error?: string }> {
  override state: { error?: string } = {};

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : String(error) };
  }

  override render() {
    if (this.state.error === undefined) return this.props.children;
    return (
      <main role="alert" className="flex min-h-full flex-col justify-center gap-4 p-6">
        <h1 className="t-title">{t('crash.title')}</h1>
        <p className="t-body">{t('crash.hint')}</p>
        <p className="t-body break-words text-steel-text">{this.state.error}</p>
        <BigButton fullWidth onClick={() => window.location.reload()}>
          {t('crash.reload')}
        </BigButton>
      </main>
    );
  }
}
