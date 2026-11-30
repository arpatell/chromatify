import { sanitizeAnalyticsEvent } from './analytics';

test.each([
  ['https://chromatify.vercel.app/?owner=Alex&songs=private-list&aura=123456', 'https://chromatify.vercel.app/'],
  ['https://chromatify.vercel.app/callback?code=private-code#access_token=private-token', 'https://chromatify.vercel.app/callback'],
  ['https://chromatify.vercel.app/about/', 'https://chromatify.vercel.app/about/'],
])('analytics records the page without query or fragment data: %s', (url, expected) => {
  const event = { type: 'pageview', url };
  expect(sanitizeAnalyticsEvent(event)).toEqual({ type: 'pageview', url: expected });
  expect(event.url).toBe(url);
});

test('malformed event URLs are dropped', () => {
  expect(sanitizeAnalyticsEvent({ type: 'pageview', url: 'not a URL' })).toBeNull();
});
