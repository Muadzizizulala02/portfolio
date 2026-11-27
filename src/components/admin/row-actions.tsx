type RowActionsProps = {
  subject: string;
  editLabel?: string;
  pending: boolean;
  error: string | null;
  onEdit: () => void;
  onDelete: () => void;
};

const buttonClass = "rounded border px-2 py-1";

export function RowActions({
  subject,
  editLabel = "Edit",
  pending,
  error,
  onEdit,
  onDelete,
}: RowActionsProps) {
  return (
    <>
      <div className="flex gap-2">
        <button
          type="button"
          className={buttonClass}
          aria-label={`${editLabel} ${subject}`}
          onClick={onEdit}
        >
          {editLabel}
        </button>
        <button
          type="button"
          className={buttonClass}
          aria-label={`Delete ${subject}`}
          disabled={pending}
          onClick={onDelete}
        >
          Delete
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </>
  );
}
