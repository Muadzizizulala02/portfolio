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
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 text-center">
      <PageHeader title="Blog" intro={INTRO} />
      {posts.length > 0 ? (
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-12 text-left">
          {posts.map((post) => (
            <div key={post.id} className="w-full sm:w-[calc(50%-0.75rem)]">
              <PostCard post={post} headingLevel={2} />
            </div>
          ))}
        </div>
      ) : (
        <EmptyState>No posts published yet.</EmptyState>
      )}
    </div>
  );
}
