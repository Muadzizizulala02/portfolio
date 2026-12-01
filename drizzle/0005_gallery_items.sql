CREATE TABLE "gallery_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"media_id" uuid,
	"thumbnail_media_id" uuid,
	"video_url" text,
	"thumbnail_url" text,
	"caption" text DEFAULT '' NOT NULL,
	"date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gallery_items_mediaId_unique" UNIQUE("media_id"),
	CONSTRAINT "gallery_items_thumbnailMediaId_unique" UNIQUE("thumbnail_media_id"),
	CONSTRAINT "gallery_items_one_source" CHECK (num_nonnulls("gallery_items"."media_id", "gallery_items"."video_url") = 1)
);
--> statement-breakpoint
ALTER TABLE "gallery_items" ADD CONSTRAINT "gallery_items_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_items" ADD CONSTRAINT "gallery_items_thumbnail_media_id_media_id_fk" FOREIGN KEY ("thumbnail_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;