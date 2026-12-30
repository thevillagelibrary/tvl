import { pages } from '@/constants';

const SITE_NAME = 'The Village Library, Skidaway Island';

// Routes that are not in the `pages` navigation array
const otherTitles = {
  '/menu': 'Menu',
  '/upcomingevents': 'Upcoming Events',
};

export default function getPageTitle(pathname) {
  const path = pathname.toLowerCase().replace(/\/+$/, '');
  const [, pagePath = '', subPagePath] = path.split('/');
  const page = pages.find((page) => page.path === pagePath);
  const name = subPagePath
    ? page?.subPages.find((subPage) => subPage.path === subPagePath)?.name
    : otherTitles[path] ?? (pagePath && page?.name);

  return name ? `${name} | ${SITE_NAME}` : SITE_NAME;
}
