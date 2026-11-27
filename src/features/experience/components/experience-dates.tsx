"use client";

import { useState } from "react";
import { FormField } from "@/components/admin/form-field";
import type { FieldErrors } from "@/lib/action-result";

type ExperienceDatesProps = {
  initialStart: string;
  initialEnd: string | null;
  isNew: boolean;
  errors: FieldErrors;
};

const inputClass = "rounded border p-2 disabled:opacity-50";

export function ExperienceDates({ initialStart, initialEnd, isNew, errors }: ExperienceDatesProps) {
  const [current, setCurrent] = useState(!isNew && initialEnd === null);
  const [endDate, setEndDate] = useState(initialEnd ?? "");

  function toggleCurrent(checked: boolean): void {
    setCurrent(checked);
    if (checked) setEndDate("");
  }

  return (
    <>
      <FormField name="startDate" label="Start date" errors={errors.startDate}>
        {(control) => (
          <input
            {...control}
            type="date"
            defaultValue={initialStart}
            required
            className={inputClass}
          />
        )}
      </FormField>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="current"
          checked={current}
          onChange={(event) => toggleCurrent(event.target.checked)}
        />
        I currently work here
      </label>
      <FormField name="endDate" label="End date" errors={errors.endDate}>
        {(control) => (
          <input
            {...control}
            type="date"
            value={endDate}
            disabled={current}
            onChange={(event) => setEndDate(event.target.value)}
            className={inputClass}
          />
        )}
      </FormField>
    </>
  );
}
