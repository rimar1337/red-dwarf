import type { SupportProviderLogoName } from "./supportProviderLogos";

export type SupportProvider = {
  name: string;
  logo: SupportProviderLogoName;
  domain: string;
  pathPrefix?: string;
};

// mirrors bsky-social-app src/features/profileLinks/providers.ts
export const SUPPORT_PROVIDERS: SupportProvider[] = [
  { name: "BackerKit", logo: "BackerKit", domain: "backerkit.com" },
  { name: "Big Cartel", logo: "BigCartel", domain: "bigcartel.com" },
  { name: "Boosty", logo: "Boosty", domain: "boosty.to" },
  { name: "BOOTH", logo: "Booth", domain: "booth.pm" },
  {
    name: "Buy Me a Coffee",
    logo: "BuyMeACoffee",
    domain: "buymeacoffee.com",
  },
  { name: "Cash App", logo: "CashApp", domain: "cash.app" },
  {
    name: "Chuffed",
    logo: "Chuffed",
    domain: "chuffed.org",
    pathPrefix: "/campaign/",
  },
  {
    name: "Chuffed",
    logo: "Chuffed",
    domain: "chuffed.org",
    pathPrefix: "/project/",
  },
  { name: "Crowdfundr", logo: "Crowdfundr", domain: "crowdfundr.com" },
  { name: "Donorbox", logo: "Donorbox", domain: "donorbox.org" },
  { name: "Etsy", logo: "Etsy", domain: "etsy.com" },
  { name: "Fourthwall", logo: "Fourthwall", domain: "fourthwall.com" },
  { name: "Givebutter", logo: "Givebutter", domain: "givebutter.com" },
  { name: "GiveSendGo", logo: "GiveSendGo", domain: "givesendgo.com" },
  { name: "GoFundMe", logo: "GoFundMe", domain: "gofundme.com" },
  {
    name: "GitHub Sponsors",
    logo: "Github",
    domain: "github.com",
    pathPrefix: "/sponsors/",
  },
  { name: "Gumroad", logo: "Gumroad", domain: "gumroad.com" },
  { name: "Indiegogo", logo: "Indiegogo", domain: "indiegogo.com" },
  {
    name: "INPRNT",
    logo: "Inprint",
    domain: "inprnt.com",
    pathPrefix: "/gallery/",
  },
  { name: "itch.io", logo: "ItchIo", domain: "itch.io" },
  { name: "JustGiving", logo: "JustGiving", domain: "justgiving.com" },
  { name: "Kickstarter", logo: "Kickstarter", domain: "kickstarter.com" },
  { name: "Ko-fi", logo: "KoFi", domain: "ko-fi.com" },
  { name: "Liberapay", logo: "Liberapay", domain: "liberapay.com" },
  {
    name: "Open Collective",
    logo: "OpenCollective",
    domain: "opencollective.com",
  },
  { name: "Patreon", logo: "Patreon", domain: "patreon.com" },
  {
    name: "PayPal",
    logo: "PayPal",
    domain: "paypal.com",
    pathPrefix: "/paypalme/",
  },
  { name: "PayPal", logo: "PayPal", domain: "paypal.me" },
  { name: "pixivFANBOX", logo: "PixivFanbox", domain: "fanbox.cc" },
  { name: "Redbubble", logo: "Redbubble", domain: "redbubble.com" },
  { name: "Skeb", logo: "Skeb", domain: "skeb.jp" },
  { name: "Stripe", logo: "Stripe", domain: "buy.stripe.com" },
  { name: "Stripe", logo: "Stripe", domain: "donate.stripe.com" },
  { name: "Substack", logo: "Substack", domain: "substack.com" },
  { name: "Throne", logo: "Throne", domain: "throne.com" },
  { name: "Venmo", logo: "Venmo", domain: "venmo.com" },
  { name: "VGen", logo: "Vgen", domain: "vgen.co" },
  { name: "Zeffy", logo: "Zeffy", domain: "zeffy.com" },
];

function parseWebUrl(url: string): URL | undefined {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function hostMatchesDomain(host: string, domain: string) {
  return host === domain || host.endsWith(`.${domain}`);
}

function isAccountUrl(parsed: URL, provider: SupportProvider) {
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase().replace(/\/+$/, "");
  if (provider.pathPrefix) {
    const prefix = provider.pathPrefix.replace(/\/+$/, "");
    return path.startsWith(`${prefix}/`);
  }
  const isAccountSubdomain =
    host !== provider.domain && host !== `www.${provider.domain}`;
  return isAccountSubdomain || path.length > 0;
}

export function getSupportProvider(url: string): SupportProvider | undefined {
  const parsed = parseWebUrl(url);
  if (!parsed) return undefined;
  const host = parsed.hostname.toLowerCase();
  return SUPPORT_PROVIDERS.find(
    (provider) =>
      hostMatchesDomain(host, provider.domain) &&
      isAccountUrl(parsed, provider),
  );
}

export function getLinkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function linkLabel(url: string, title?: string): string {
  const provider = getSupportProvider(url);
  return title || (provider ? `Support on ${provider.name}` : getLinkHost(url));
}
