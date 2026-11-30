ALTER TABLE "certificates" ADD COLUMN "icon_slug" text;--> statement-breakpoint
ALTER TABLE "certificates" ADD COLUMN "icon_media_id" uuid;--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_icon_media_id_media_id_fk" FOREIGN KEY ("icon_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;