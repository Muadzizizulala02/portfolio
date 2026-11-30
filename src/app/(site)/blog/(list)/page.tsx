import type { Metadata } from "next";
import { PostCard } from "@/components/site/post-card";
import { EmptyState, PageHeader } from "@/components/site/section";
import { listPublishedPosts } from "@/features/posts/repository";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

const INTRO = "Notes on building and running software.";

export function generateMetadata(): Metadata {
  return pageMetadata({ title: "Blog", description: INTRO, path: "/blog" });
}

export default async function BlogPage() {
  const posts = await listPublishedPosts();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Blog" intro={INTRO} />
      {posts.length > 0 ? (
        <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} headingLevel={2} />
          ))}
        </div>
      ) : (
        <EmptyState>No posts published yet.</EmptyState>
      )}
    </div>
  );
}
