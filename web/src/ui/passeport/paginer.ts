/** Les tampons du passeport de fin, `parPage` par page (spec passeport : 3, soit 6 par double page). */
export function paginer<T>(items: readonly T[], parPage: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += parPage) pages.push(items.slice(i, i + parPage));
  return pages;
}
