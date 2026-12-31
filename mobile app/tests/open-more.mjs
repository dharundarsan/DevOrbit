export async function openMore(page, destination = 'Open workspace') {
  await page.getByRole('tab', { name: 'More', exact: true }).click();
  await page.getByRole('heading', { name: 'More destinations', exact: true }).waitFor();
  const name = destination === 'Daily Revision' ? /^Daily Revision \d+ due$/ : destination;
  await page.getByRole('button', { name, exact: true }).filter({ visible: true }).last().click();
  await page.getByRole('heading', { name: 'More destinations', exact: true }).waitFor({ state: 'hidden' });
}
