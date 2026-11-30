"use client";

import { SortableList } from "@/components/admin/sortable-list";
import { MediaUpload } from "@/features/media/components/media-upload";
import { publicMediaUrl } from "@/features/media/public-url";
import type { FieldErrors } from "@/lib/action-result";
import { MAX_CAPTION_LENGTH, MAX_SCREENSHOTS, type ProjectEdit } from "../schema";
import { NO_ERRORS, useScreenshotItems, type Item } from "./use-screenshot-items";

type ScreenshotEditorProps = {
  initial: ProjectEdit["screenshots"];
  publicBaseUrl: string;
  errors?: FieldErrors;
  onEdit?: () => void;
};

const PREVIEW_WIDTH = 160;

function ErrorList({ messages }: { messages: readonly string[] }) {
  if (messages.length === 0) return null;
  return (
    <ul role="alert" className="text-sm text-danger">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
}

type RowProps = {
  item: Item;
  index: number;
  publicBaseUrl: string;
  errors: readonly string[];
  onCaption: (caption: string) => void;
  onRemove: () => void;
};

function ScreenshotRow({ item, index, publicBaseUrl, errors, onCaption, onRemove }: RowProps) {
  const label = `screenshot ${index + 1}`;
  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name="screenshotMediaId" value={item.media.id} />
      <div className="flex flex-col items-start gap-3 sm:flex-row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={publicMediaUrl(item.media, PREVIEW_WIDTH, publicBaseUrl)}
          alt={item.caption || `Preview of ${label}`}
          width={PREVIEW_WIDTH}
          className="h-auto"
        />
        <div className="flex flex-col gap-2 self-stretch sm:flex-1">
          <input
            type="text"
            name="screenshotCaption"
            aria-label={`Caption for ${label}`}
            value={item.caption}
            maxLength={MAX_CAPTION_LENGTH}
            placeholder="Caption (optional)"
            onChange={(event) => onCaption(event.target.value)}
            className="rounded border p-2"
          />
          <button
            type="button"
            className="self-start rounded border px-2 py-1"
            aria-label={`Remove ${label}`}
            onClick={onRemove}
          >
            Remove
          </button>
        </div>
      </div>
      <ErrorList messages={errors} />
    </div>
  );
}

function rowErrors(errors: FieldErrors, index: number): string[] {
  return [
    ...(errors[`screenshots.${index}.mediaId`] ?? []),
    ...(errors[`screenshots.${index}.caption`] ?? []),
  ];
}

export function ScreenshotEditor({
  initial,
  publicBaseUrl,
  errors = NO_ERRORS,
  onEdit,
}: ScreenshotEditorProps) {
  const shots = useScreenshotItems(initial, errors, onEdit);

  return (
    <fieldset className="flex flex-col gap-3 rounded border p-3">
      <legend className="px-1 font-medium">Screenshots</legend>
      {shots.items.length === 0 ? <p>No screenshots yet</p> : null}
      <SortableList
        label="Screenshots"
        items={shots.items}
        itemLabel={(_item, index) => `screenshot ${index + 1}`}
        onReorder={shots.reorder}
        renderItem={(item, index) => (
          <ScreenshotRow
            item={item}
            index={index}
            publicBaseUrl={publicBaseUrl}
            errors={rowErrors(shots.visibleErrors, index)}
            onCaption={(caption) => shots.setCaption(item.id, caption)}
            onRemove={() => shots.remove(item.id)}
          />
        )}
      />
      {shots.full ? (
        <p>
          {MAX_SCREENSHOTS} of {MAX_SCREENSHOTS} screenshots. Remove one to add another.
        </p>
      ) : (
        <MediaUpload
          kind="image"
          publicBaseUrl={publicBaseUrl}
          onUploaded={shots.add}
          label="Upload screenshots"
          multiple
          maxFiles={MAX_SCREENSHOTS - shots.items.length}
        />
      )}
      <ErrorList messages={shots.visibleErrors.screenshots ?? []} />
    </fieldset>
  );
}
