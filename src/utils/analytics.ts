/** The fields of a Vercel Analytics event this app inspects. */
export interface AnalyticsEvent {
  type: string;
  url: string;
}

// Share links and OAuth callbacks contain details that don't belong in analytics.
export const sanitizeAnalyticsEvent = <T extends AnalyticsEvent>(event: T): T | null => {
  try {
    const url = new URL(event.url);
    url.search = '';
    url.hash = '';
    return { ...event, url: url.toString() };
  } catch {
    return null;
  }
};
