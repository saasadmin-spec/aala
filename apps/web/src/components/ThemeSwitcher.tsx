import { t } from '../i18n/t';
import { useTheme, type ThemePreference } from '../theme/theme';
import { BigButton } from './BigButton';

const OPTIONS: ThemePreference[] = ['system', 'light', 'dark'];

export function ThemeSwitcher() {
  const { preference, setPreference } = useTheme();
  return (
    <div className="flex gap-2" role="radiogroup">
      {OPTIONS.map((opt) => (
        <BigButton
          key={opt}
          role="radio"
          aria-checked={preference === opt}
          variant={preference === opt ? 'primary' : 'secondary'}
          onClick={() => setPreference(opt)}
        >
          {t(`theme.${opt}`)}
        </BigButton>
      ))}
    </div>
  );
}
