import type { FieldErrors } from "@/lib/action-result";

type ErrorSummaryProps = {
  error?: string;
  fieldErrors?: FieldErrors;
  labels?: Readonly<Record<string, string>>;
};

export function ErrorSummary({ error, fieldErrors, labels = {} }: ErrorSummaryProps) {
  if (!error) return null;
  const entries = Object.entries(fieldErrors ?? {}).flatMap(([field, messages]) =>
    messages.map((message) => ({ field, text: `${labels[field] ?? field}: ${message}` })),
  );

  return (
    <div role="alert" className="rounded border border-red-700 p-3 text-red-700">
      <p>{error}</p>
      {entries.length > 0 ? (
        <ul className="list-disc pl-5">
          {entries.map(({ field, text }) => (
            <li key={`${field}-${text}`}>{text}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
