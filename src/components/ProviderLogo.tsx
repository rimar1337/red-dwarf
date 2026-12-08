import type { SupportProvider } from "~/utils/profileLinks";
import { SUPPORT_PROVIDER_LOGOS } from "~/utils/supportProviderLogos";

export function ProviderLogo({
  provider,
  className,
}: {
  provider: SupportProvider;
  className?: string;
}) {
  const logo = SUPPORT_PROVIDER_LOGOS[provider.logo];
  return (
    <svg
      viewBox={logo.viewBox}
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d={logo.path} />
    </svg>
  );
}
