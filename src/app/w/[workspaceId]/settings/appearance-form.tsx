'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ACCENTS, BACKGROUNDS, FONTS, accentIds, backgroundIds, fontIds, resolveAppearance, type Appearance } from '@/lib/appearance';
import { fontVariableClass } from '@/lib/appearance-fonts';

type Props = { workspaceId: string; initial: Appearance };

const everyFontVariable = Object.values(fontVariableClass).filter(Boolean).join(' ');

/** One tile: a visually hidden native radio (arrow keys and grouping come from the browser) plus a preview and a text label. */
function Tile({ name, value, label, checked, onSelect, children }: {
  name: string; value: string; label: string; checked: boolean; onSelect: () => void; children: React.ReactNode;
}) {
  return (
    <label className="relative cursor-pointer">
      <input type="radio" name={name} value={value} checked={checked} onChange={onSelect} className="peer sr-only" />
      <span className="flex h-full flex-col gap-2 rounded-xl border border-border bg-card/60 p-2.5 text-sm transition peer-checked:border-primary peer-checked:ring-2 peer-checked:ring-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background">
        <span aria-hidden="true" className="flex h-10 items-center justify-center overflow-hidden rounded-md">{children}</span>
        <span className="font-medium">{label}</span>
      </span>
    </label>
  );
}

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  const id = `appearance-${legend.toLowerCase()}`;
  return (
    <div className="grid gap-2">
      <p id={id} className="text-sm font-medium">{legend}</p>
      <div role="radiogroup" aria-labelledby={id} className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>
    </div>
  );
}

/**
 * Edits the Workspace Appearance as three radio groups. A selection previews at once by setting the
 * same variables and classes the Workspace layout sets; nothing is stored until Save. Independent of
 * the name-and-instructions form. The server validates and re-checks the Owner role.
 */
export function AppearanceForm({ workspaceId, initial }: Props) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [selected, setSelected] = useState(initial);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const preview = resolveAppearance(selected);

  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setStatus('');
    setError('');
    try {
      const response = await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/appearance`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(selected),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        setError(body?.error ?? 'Something went wrong. Try again.');
        return;
      }
      const stored = await response.json() as Appearance;
      setSaved(stored);
      setSelected(stored);
      setStatus('Appearance saved.');
      router.refresh();
    } catch {
      setError('Something went wrong. Try again.');
    } finally {
      setPending(false);
    }
  }

  function reset() {
    setSelected(saved);
    setStatus('');
    setError('');
  }

  const { image, gradient } = preview.background;

  return (
    <div
      data-testid="appearance-preview"
      className={['workspace-appearance', everyFontVariable, fontVariableClass[preview.font.id]].filter(Boolean).join(' ')}
      data-background={preview.background.id}
      data-font={preview.font.id}
      data-accent={preview.accent.id}
      style={preview.style}
    >
      <form onSubmit={save} className="grid gap-6">
        <div className="relative overflow-hidden rounded-xl border border-border bg-background p-4">
          {(image || gradient) && (
            <div aria-hidden="true" className="absolute inset-0 bg-cover bg-bottom opacity-30 dark:opacity-50" style={{ backgroundImage: image ?? gradient ?? undefined }} />
          )}
          <div className="relative flex flex-wrap items-center gap-3">
            <p className="text-sm">Preview: this is how text looks in this Workspace.</p>
            <span className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">Your message</span>
          </div>
        </div>

        <Group legend="Background">
          {backgroundIds.map(id => (
            <Tile key={id} name="background" value={id} label={BACKGROUNDS[id].label} checked={selected.background === id} onSelect={() => setSelected({ ...selected, background: id })}>
              <span
                className="block size-full border border-border bg-background bg-cover bg-center"
                style={{ backgroundImage: BACKGROUNDS[id].image ?? BACKGROUNDS[id].gradient ?? undefined }}
              />
            </Tile>
          ))}
        </Group>

        <Group legend="Font">
          {fontIds.map(id => (
            <Tile key={id} name="font" value={id} label={FONTS[id].label} checked={selected.font === id} onSelect={() => setSelected({ ...selected, font: id })}>
              <span className="text-2xl" style={{ fontFamily: resolveAppearance({ font: id }).style['--app-font-sans'] }}>Aa</span>
            </Tile>
          ))}
        </Group>

        <Group legend="Accent">
          {accentIds.map(id => (
            <Tile key={id} name="accent" value={id} label={ACCENTS[id].label} checked={selected.accent === id} onSelect={() => setSelected({ ...selected, accent: id })}>
              <span className="block size-8 rounded-full border border-border" style={{ backgroundColor: ACCENTS[id].swatch }} />
            </Tile>
          ))}
        </Group>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending}>Save appearance</Button>
          <Button type="button" variant="outline" onClick={reset} disabled={pending}>Reset</Button>
          {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      </form>
    </div>
  );
}
