import Link from "next/link";
import { MediaImage } from "@/features/media/components/media-image";
import type { PostCard as PostCardData } from "@/features/posts/schema";
import { formatDate } from "@/lib/date";
import { DetailPending } from "./detail-pending";

type PostCardProps = {
  post: PostCardData;
  headingLevel?: 2 | 3;
};

export function PostMeta({
  post,
}: {
  post: Pick<PostCardData, "publishedAt" | "readTimeMinutes">;
}) {
  return (
    <span className="flex gap-3 font-mono text-xs text-muted">
      <time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt)}</time>
      <span>{post.readTimeMinutes} min read</span>
    </span>
  );
}

export function PostCard({ post, headingLevel = 3 }: PostCardProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <Link href={`/blog/${post.slug}`} className="group flex flex-col gap-3">
      <span className="font-display grid aspect-video place-items-center overflow-hidden rounded-lg border bg-surface text-4xl font-bold text-muted">
        {post.cover ? (
          <MediaImage
            media={post.cover}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            alt=""
            className="size-full object-contain transition-transform group-hover:scale-105"
          />
        ) : (
          <span aria-hidden="true">{post.title.charAt(0)}</span>
        )}
      </span>
      <Heading className="text-lg font-semibold tracking-tight underline-offset-4 group-hover:underline group-hover:decoration-accent">
        {post.title}
      </Heading>
      <span className="text-[0.9375rem] leading-relaxed text-muted">{post.excerpt}</span>
      <PostMeta post={post} />
      <DetailPending />
    </Link>
  );
}
