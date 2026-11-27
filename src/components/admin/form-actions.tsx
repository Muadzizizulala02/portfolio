type FormActionsProps = { submitLabel: string; pending: boolean; onCancel?: () => void };

export function FormActions({ submitLabel, pending, onCancel }: FormActionsProps) {
  return (
    <div className="flex gap-3">
      <button type="submit" disabled={pending} className="rounded border px-4 py-2">
        {submitLabel}
      </button>
      {onCancel ? (
        <button type="button" className="rounded border px-4 py-2" onClick={onCancel}>
          Cancel
        </button>
      ) : null}
    </div>
  );
}
