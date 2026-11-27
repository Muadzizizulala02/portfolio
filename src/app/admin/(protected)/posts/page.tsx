import { PostsManager } from "@/features/posts/components/posts-manager";
import { listAllPosts } from "@/features/posts/repository";
import { requireOwner } from "@/lib/auth/owner";

export default async function AdminPostsPage() {
  // Layouts don't re-render on client navigation, so every page re-checks
  await requireOwner();

  const posts = await listAllPosts();

  return (
    <main className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">Posts</h1>
      <PostsManager posts={posts} />
    </main>
  );
}
