ALTER TYPE "public"."media_kind" ADD VALUE 'video';--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "demo_video_media_id" uuid;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_demo_video_media_id_media_id_fk" FOREIGN KEY ("demo_video_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;