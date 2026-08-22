import { LanguageBar } from '@/components/data/language-bar';
import { getLanguages } from '@/lib/api';
import { languageTrackedSetLabel } from '@/lib/copy';

export const metadata = {
  title: 'Languages · Tech Radar',
};

export default async function LanguagesPage() {
  const languages = await getLanguages();
  const maxTrackedCount = Math.max(1, ...languages.map((l) => l.trackedCount));

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-3xl">Languages</h1>
      <p className="mt-1 text-sm text-muted-foreground">{languageTrackedSetLabel(languages.length)}</p>

      {languages.length === 0 ? (
        <p className="mt-8 border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No language has reached 3 tracked repositories yet — check back as more history accumulates.
        </p>
      ) : (
        <div className="mt-6">
          {languages.map((stat) => (
            <LanguageBar key={stat.language} stat={stat} maxTrackedCount={maxTrackedCount} />
          ))}
        </div>
      )}
    </div>
  );
}
