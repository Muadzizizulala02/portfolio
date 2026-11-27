"use client";

import { PublishingControls } from "@/components/admin/publishing-controls";
import { deletePost, setPostStatus } from "../actions";
import type { PublishStatus } from "../schema";

type PostStatusActionsProps = { id: string; title: string; status: PublishStatus };

export function PostStatusActions({ id, title, status }: PostStatusActionsProps) {
  return (
    <PublishingControls
      id={id}
      title={title}
      status={status}
      noun="post"
      listHref="/admin/posts"
      setStatus={setPostStatus}
      remove={deletePost}
    />
  );
}
