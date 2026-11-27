import Link from "next/link";
import { notFound } from "next/navigation";
import { UnsavedChangesProvider } from "@/components/admin/unsaved-changes";
import { env } from "@/env";
import { PostForm } from "@/features/posts/components/post-form";
import { PostStatusActions } from "@/features/posts/components/post-status-actions";
import { getPostForEdit } from "@/features/posts/repository";
import { postIdSchema } from "@/features/posts/schema";
import { requireOwner } from "@/lib/auth/owner";

export default async function AdminEditPostPage({ params }: { params: Promise<{ id: string }> }) {
  // Layouts don't re-render on client navigation, so every page re-checks
  await requireOwner();

  const parsedId = postIdSchema.safeParse((await params).id);
  if (!parsedId.success) notFound();

  const edit = await getPostForEdit(parsedId.data);
  if (!edit) notFound();

  return (
    <main className="flex flex-col gap-6 p-6">
      <Link href="/admin/posts" className="underline">
        Back to posts
      </Link>
      <h1 className="text-2xl font-bold">Edit post</h1>
      <UnsavedChangesProvider>
        <PostStatusActions id={edit.post.id} title={edit.post.title} status={edit.post.status} />
        <PostForm edit={edit} publicBaseUrl={env.PUBLIC_MEDIA_BASE_URL} />
      </UnsavedChangesProvider>
    </main>
  );
}
