import { iconSvgPath, iconTitle } from "@/lib/icons";

type SimpleIconProps = {
  slug: string;
  className?: string;
};

export function SimpleIcon({ slug, className }: SimpleIconProps) {
  const path = iconSvgPath(slug);
  if (!path) return null;
  return (
    <svg role="img" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <title>{iconTitle(slug)}</title>
      <path d={path} />
    </svg>
  );
}
