import type { ComponentProps } from "react";
import type { Album } from "../album-schema";

export const NO_ALBUM_LABEL = "No album";

type AlbumSelectProps = ComponentProps<"select"> & { albums: readonly Album[] };

export function AlbumSelect({ albums, className, ...props }: AlbumSelectProps) {
  return (
    <select {...props} className={`rounded border bg-surface p-2 ${className ?? ""}`}>
      <option value="">{NO_ALBUM_LABEL}</option>
      {albums.map((album) => (
        <option key={album.id} value={album.id}>
          {album.name}
        </option>
      ))}
    </select>
  );
}
