export const MEDIA = {
  hero: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.56.45_PM_6b6b3793.jpeg',
  collectionFlatlay: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.56.46_PM__9__6080801d.jpeg',
  bangleStack: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.56.45_PM__3__82795865.jpeg',
  heartCombo: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.56.45_PM__4__5a489a54.jpeg',
  necklaces: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.56.46_PM__6__410cc836.jpeg',
  rings: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.56.46_PM__10__8a631542.jpeg',
  bracelets: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.56.46_PM__7__b85c6572.jpeg',
  earrings: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.56.46_PM__14__65d1f8fe.jpeg',
  butterflyHand: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.56.45_PM__5__46240a23.jpeg',
  packaging: '/assets/aistudio/WhatsApp_Image_2026-12-23_at_1.56.46_PM__9__6080801d.jpeg',
} as const;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    return null;
  }
  return null;
}

export function categoryLabel(slug: string): string {
  const map: Record<string, string> = {
    necklaces: 'Necklaces',
    rings: 'Rings',
    bracelets: 'Bracelets',
    earrings: 'Earrings',
  };
  return map[slug] || 'Jewellery';
}
