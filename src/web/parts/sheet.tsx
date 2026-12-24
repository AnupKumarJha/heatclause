import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { S } from '../words.ts';
import { useWide } from './shadow.tsx';
import { useText } from './shell.tsx';

interface Props {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
  /** Changing it scrolls the sheet back to its top. */
  subject: string;
}

/** Covers a phone; stands beside the day on a wide screen, where the rest of the page stays in use. */
export function Sheet({ title, onClose, children, subject }: Props) {
  const t = useText();
  const wide = useWide();
  const box = useRef<HTMLDialogElement>(null);
  /** Where the keyboard was, so that closing puts it back. */
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    opener.current ??= document.activeElement;
    if (el.open) el.close();
    if (wide) el.show();
    else el.showModal();
  }, [wide]);
  useEffect(
    () => () => {
      if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus();
    },
    [],
  );
  useEffect(() => {
    const el = box.current;
    if (document.activeElement && !el?.contains(document.activeElement))
      opener.current = document.activeElement;
    el?.scrollTo(0, 0);
    el?.querySelector('h2')?.focus({ preventScroll: true });
  }, [subject]);
  useEffect(() => {
    const el = box.current;
    const back = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      e.preventDefault();
      onClose();
    };
    // Escape in a modal dialog arrives as "cancel"; beside the page it is an ordinary key.
    el?.addEventListener('cancel', back);
    if (wide) window.addEventListener('keydown', back);
    return () => {
      el?.removeEventListener('cancel', back);
      window.removeEventListener('keydown', back);
    };
  }, [wide, onClose]);
  return (
    <dialog class="sheet" ref={box} aria-label={title}>
      <header>
        <h2 tabIndex={-1}>{title}</h2>
        <button type="button" class="quiet" onClick={onClose}>
          {t(S.close)}
        </button>
      </header>
      {children}
    </dialog>
  );
}
