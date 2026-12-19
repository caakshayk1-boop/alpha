// The app home's one boot script (the CSP keeps every script a file): the offline state and the service worker, as the shell does.
import { initAppShell } from '@askakshay/ui/app-shell';
import { proShell } from '@askakshay/ui/pro/shell';
initAppShell();
// The askakshay Pro shell (19 Dec 2026): sliding tab pill, glass header on scroll, cards rising in on each tab, the run
// counts counting up once. The home scrolls inside .hub-main, not the window.
proShell({
  tabs: '.tabbar-m',
  active: ':scope > [aria-current]',
  main: '.hub-view',
  cards: '.hub-view > :is(section, .card, div, button)',
  figures: '.tw-run-counts b',
  scroller: '.hub-main',
  page: () => document.querySelector('.hub-title')?.textContent,
});
