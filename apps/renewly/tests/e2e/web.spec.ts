import {test,expect} from '@playwright/test';
test('landing CTA and public notices work',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');await expect(page.getByRole('heading',{name:/Life has dates/})).toBeVisible();
  await page.screenshot({path:`docs/previews/landing-${page.viewportSize()?.width}.png`,animations:'disabled'});
  await page.getByRole('link',{name:/What to try in the preview/}).click();
  await expect(page.getByRole('heading',{name:/Try the quieter list/})).toBeVisible();
  await page.goto('/privacy');await expect(page.getByRole('heading',{name:/Your dates/})).toBeVisible();
  expect(errors).toEqual([]);
});
test('country pages and responsive layout',async({page})=>{
  await page.goto('/');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.locator('.countries a').filter({hasText:'MY'}).click();
  await expect(page.getByText(/displayed in MYR/)).toBeVisible();
  await expect(page.getByRole('heading',{name:'Car insurance'})).toBeVisible();
});
