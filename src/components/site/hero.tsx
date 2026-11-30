import { MediaImage } from "@/features/media/components/media-image";
import type { Media } from "@/features/media/schema";
import type { Profile } from "@/features/profile/schema";
import { ResumeLink } from "./resume-link";

type HeroProps = {
  profile: Pick<Profile, "name" | "headline">;
  avatar: Media | null;
  resume: Media | null;
};

export function Hero({ profile, avatar, resume }: HeroProps) {
  return (
    <header className="flex flex-col-reverse gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-4xl font-bold sm:text-display">{profile.name}</h1>
        <p className="text-lg leading-relaxed text-muted">{profile.headline}</p>
        {resume ? <ResumeLink resume={resume} /> : null}
      </div>
      {avatar ? (
        <span className="block aspect-square size-24 shrink-0 overflow-hidden rounded-full border bg-surface sm:size-32">
          <MediaImage
            media={avatar}
            sizes="128px"
            alt={avatar.alt || profile.name}
            className="size-full object-cover"
          />
        </span>
      ) : null}
    </header>
  );
}
