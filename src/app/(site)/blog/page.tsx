import type { Metadata } from "next";
import { PostCard } from "@/components/site/post-card";
import { EmptyState, PageHeader } from "@/components/site/section";
import { listPublishedPosts } from "@/features/posts/repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Blog" };

export default async function BlogPage() {
  const posts = await listPublishedPosts();
  return (
    <div className="flex flex-col gap-12">
      <PageHeader title="Blog" intro="Notes on building and running software." />
      {posts.length > 0 ? (
        <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2">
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
