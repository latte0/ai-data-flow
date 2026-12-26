import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

/** リスクのダイアログの下に固定する、ボタンの並び。 */
export const DialogActions = ({ children }: { children: ReactNode }) => (
  <div className="sticky -bottom-6 -mx-6 -mb-6 flex flex-wrap justify-end gap-2 border-t border-gray-200 bg-white px-6 py-3">
    {children}
  </div>
);

export const ActionButton = ({
  primary,
  busy,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; busy?: boolean }) => (
  <button
    type="button"
    {...props}
    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${
      primary ? 'bg-primary text-white' : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
    }`}
  >
    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
    {children}
  </button>
);

export const DialogError = ({ children }: { children: ReactNode }) =>
  children ? (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {children}
    </p>
  ) : null;

export const DialogWaiting = ({ children }: { children: ReactNode }) => (
  <p className="flex items-center gap-2 rounded-md bg-gray-50 px-4 py-8 text-sm text-gray-600" aria-live="polite">
    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
    {children}
  </p>
);
