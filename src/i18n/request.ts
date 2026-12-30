import { locale as localeParam } from 'next/root-params';
import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { routing } from './routing';

export default getRequestConfig(async ({ locale: requested }) => {
  const param = requested ?? (await localeParam());
  // Addresses that skip the proxy, like "/file.html", land here with no language in them.
  const locale = hasLocale(routing.locales, param) ? param : routing.defaultLocale;
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default };
});
