import { useSyncExternalStore } from 'react';

import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { Modal } from '../../../webview-ui/src/components/ui/Modal.js';
import { MANDO_SOON_TITLE, MANDO_TABS } from './constants.js';
import { mandoStore } from './mandoStore.js';

/** Widths of the placeholder rows on an empty tab (a list that hasn't arrived yet). */
const PLACEHOLDER_ROWS = ['w-3/4', 'w-1/2', 'w-2/3'];

/**
 * The HQ panel (features/mando): one tab per part of the floor (the list, what's coming, projects, the workshop).
 * Opens from the guide or from a part's main piece, on that part's tab. Its parts come in later; for now each tab
 * says what it will hold.
 */
export function MandoPanel() {
  const { guia, open, tab } = useSyncExternalStore(
    mandoStore.subscribe,
    mandoStore.get,
    mandoStore.get,
  );
  if (!open) return null;
  const current = MANDO_TABS.find((t) => t.id === tab) ?? MANDO_TABS[0];

  return (
    <Modal isOpen onClose={() => mandoStore.close()} title={guia} className="w-[min(640px,94vw)]">
      <div className="max-h-[75vh] overflow-y-auto px-10 pb-6 flex flex-col gap-8 text-sm text-text">
        <div className="flex flex-wrap gap-4" role="tablist">
          {MANDO_TABS.map((t) => (
            <Button
              key={t.id}
              size="sm"
              role="tab"
              aria-selected={t.id === current.id}
              variant={t.id === current.id ? 'active' : 'default'}
              onClick={() => mandoStore.setTab(t.id)}
            >
              {t.label}
            </Button>
          ))}
        </div>

        <section
          role="tabpanel"
          aria-label={current.label}
          className="flex flex-col gap-6 border-2 border-border p-8 bg-bg-dark"
        >
          <div className="flex items-baseline justify-between gap-8">
            <span className="text-lg text-accent-bright">{current.label}</span>
            <span className="text-xs text-text-muted uppercase">{MANDO_SOON_TITLE}</span>
          </div>
          <div className="flex flex-col gap-4" aria-hidden>
            {PLACEHOLDER_ROWS.map((w, i) => (
              <div key={i} className="flex items-center gap-4">
                <span className="w-8 h-8 border-2 border-border shrink-0" />
                <span className={`h-4 bg-border ${w}`} />
              </div>
            ))}
          </div>
          <p className="text-text-muted">{current.soon}</p>
        </section>
      </div>
    </Modal>
  );
}
