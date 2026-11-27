import Link from "next/link";
import { formatDate } from "@/lib/date";
import type { PostSummary } from "../schema";
import { NewPostForm } from "./new-post-form";

type PostsManagerProps = { posts: readonly PostSummary[] };

const badgeClass = "rounded border px-2 py-0.5 text-sm";

function PostRow({ post }: { post: PostSummary }) {
  return (
    <li className="flex flex-wrap items-center gap-2">
      <Link href={`/admin/posts/${post.id}`} className="font-bold underline">
        {post.title}
      </Link>
      <span className={badgeClass}>{post.status === "published" ? "Published" : "Draft"}</span>
      {post.publishedAt ? <span className="text-sm">{formatDate(post.publishedAt)}</span> : null}
    </li>
  );
}

export function PostsManager({ posts }: PostsManagerProps) {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <section aria-labelledby="new-post-heading" className="flex flex-col gap-3">
        <h2 id="new-post-heading" className="text-xl font-bold">
          New post
        </h2>
        <NewPostForm />
      </section>
      <section aria-labelledby="posts-heading" className="flex flex-col gap-3">
        <h2 id="posts-heading" className="text-xl font-bold">
          Posts
        </h2>
        {posts.length === 0 ? <p>No posts yet</p> : null}
        <ul className="flex flex-col gap-3">
          {posts.map((post) => (
            <PostRow key={post.id} post={post} />
          ))}
        </ul>
      </section>
    </div>
  );
}
