import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { MarkdownBody } from "@/components/markdown-body";
import { FRAMED_IMAGE } from "@/components/site/fit-screen";
import { PostMeta } from "@/components/site/post-card";
import { MediaImage } from "@/features/media/components/media-image";
import { getPublishedPost } from "@/features/posts/repository";
import type { PostDetail } from "@/features/posts/schema";
import { ReactionBar } from "@/features/reactions/components/reaction-bar";
import { getReactionSummary } from "@/features/reactions/repository";
import { NOT_FOUND_METADATA, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type PostPageProps = { params: Promise<{ slug: string }> };

// generateMetadata and the page read the same Post within one request.
const loadPost = cache(getPublishedPost);

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await loadPost(slug);
  if (!post) return NOT_FOUND_METADATA;
  return pageMetadata({
    title: post.title,
    description: post.excerpt,
    path: `/blog/${post.slug}`,
    publishedAt: post.publishedAt,
  });
}

function PostHeader({ post }: { post: PostDetail }) {
  return (
    <header className="flex flex-col items-center gap-5">
      <h1 className="font-display text-4xl font-bold sm:text-display">{post.title}</h1>
      <PostMeta post={post} />
      {post.cover ? (
        <MediaImage
          media={post.cover}
          sizes="(min-width: 960px) 896px, 100vw"
          alt={post.cover.alt || post.title}
          className={`mt-4 ${FRAMED_IMAGE}`}
        />
      ) : null}
    </header>
  );
}

export default async function PostPage({ params }: PostPageProps) {
  const post = await loadPost((await params).slug);
  if (!post) notFound();
  // No visitor here: the page never reads cookies; ReactionBar's mount request fills in `mine`.
  const reactions = await getReactionSummary(post.id);
  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-8 text-center">
      <PostHeader post={post} />
      <MarkdownBody html={post.bodyHtml} className="prose mx-auto max-w-[35rem] text-left" />
      <footer className="border-t pt-8">
        <ReactionBar slug={post.slug} initial={reactions} />
      </footer>
    </article>
  );
}
