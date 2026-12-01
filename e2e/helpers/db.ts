import pg from "pg";
import { E2E_DATABASE_URL } from "../env";

export const SEED_POST_SLUG = "hello-reactions";
export const SEED_POST_TITLE = "Hello Reactions";
export const SEED_PROJECT_TITLE = "Seeded Project";

export async function withClient<T>(
  connectionString: string,
  work: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

export function withE2eDb<T>(work: (client: pg.Client) => Promise<T>): Promise<T> {
  return withClient(E2E_DATABASE_URL, work);
}

export async function clearReactionsForSeedPost(): Promise<void> {
  await withE2eDb((client) =>
    client.query("DELETE FROM reactions WHERE post_id IN (SELECT id FROM posts WHERE slug = $1)", [
      SEED_POST_SLUG,
    ]),
  );
}

export async function deletePostsByTitle(title: string): Promise<void> {
  await withE2eDb((client) => client.query("DELETE FROM posts WHERE title = $1", [title]));
}

export async function deleteGalleryItemsByCaption(caption: string): Promise<void> {
  await withE2eDb((client) =>
    client.query("DELETE FROM gallery_items WHERE caption = $1", [caption]),
  );
}

export async function deleteGalleryItemsByVideoUrl(videoUrl: string): Promise<void> {
  await withE2eDb((client) =>
    client.query("DELETE FROM gallery_items WHERE video_url = $1", [videoUrl]),
  );
}

export async function deleteAlbumsByName(name: string): Promise<void> {
  await withE2eDb((client) => client.query("DELETE FROM albums WHERE name = $1", [name]));
}
