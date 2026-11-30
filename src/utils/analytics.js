// Share links and OAuth callbacks contain details that don't belong in analytics.
export const sanitizeAnalyticsEvent = (event) => {
  try {
    const url = new URL(event.url);
    url.search = '';
    url.hash = '';
    return { ...event, url: url.toString() };
  } catch {
    return null;
  }
};
