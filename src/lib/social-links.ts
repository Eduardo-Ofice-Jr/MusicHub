export type SocialLinkKey =
  | 'soundcloud'
  | 'youtube'
  | 'instagram'
  | 'tiktok'
  | 'whatsapp'
  | 'facebook';

export type SocialLinks = Partial<Record<SocialLinkKey, string>>;

export interface SocialLinkItem {
  key: SocialLinkKey;
  name: string;
  description: string;
  icon: string;
  defaultHref: string;
}

export const SOCIAL_LINKS: SocialLinkItem[] = [
  {
    key: 'soundcloud',
    name: 'SoundCloud',
    description: 'Ouvir faixas e EPs',
    icon: '/soundcloud.svg',
    defaultHref: 'https://on.soundcloud.com/5VMKxLNwnRcTXskEXL',
  },
  {
    key: 'youtube',
    name: 'YouTube',
    description: 'Ver videoclipes',
    icon: '/youtube.svg',
    defaultHref: 'https://youtube.com/@youngnisioo',
  },
  {
    key: 'instagram',
    name: 'Instagram',
    description: 'Novidades e bastidores',
    icon: '/instagram.svg',
    defaultHref: 'https://www.instagram.com/ani_sio_',
  },
  {
    key: 'tiktok',
    name: 'TikTok',
    description: 'Clipes e prévias',
    icon: '/tiktok.svg',
    defaultHref: 'https://www.tiktok.com/@young_nisioo',
  },
  {
    key: 'whatsapp',
    name: 'WhatsApp',
    description: 'Comunidade oficial',
    icon: '/whatsapp.svg',
    defaultHref: 'https://wa.me/qr/BJ4AAYXZ2TYCB1',
  },
  {
    key: 'facebook',
    name: 'Facebook',
    description: 'Atualizações e eventos',
    icon: '/facebook.svg',
    defaultHref: 'https://www.facebook.com/share/1EvzYJNKCY/',
  },
];

/**
 * Resolve o href efetivo de um link.
 *
 * - Link nunca salvo → usa o valor padrão.
 * - Link salvo (mesmo vazio) → usa o valor salvo (vazio = ocultar na home).
 */
export function getSocialHref(
  stored: SocialLinks | null | undefined,
  key: SocialLinkKey,
): string {
  const fallback =
    SOCIAL_LINKS.find((link) => link.key === key)?.defaultHref ?? '';

  if (!stored || !(key in stored)) return fallback;

  const value = stored[key];

  return typeof value === 'string' ? value.trim() : '';
}

/** Lista de links prontos para exibição na home (oculta os hrefs vazios). */
export function resolveSocialLinks(stored: SocialLinks | null | undefined) {
  return SOCIAL_LINKS.map((link) => ({
    ...link,
    href: getSocialHref(stored, link.key),
  })).filter((link) => link.href);
}
