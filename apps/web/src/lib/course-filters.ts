export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;
export const PRICES = [
  { value: '', label: 'Any price' },
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid' },
] as const;
export const SORTS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
] as const;

export interface CourseFilters {
  q: string;
  category: string[];
  level: string[];
  price: string;
  sort: string;
  page: number;
}

type SearchParams = Record<string, string | string[] | undefined>;

/** Reads filters from the address bar, ignoring anything the API would refuse. */
export function parseFilters(params: SearchParams): CourseFilters {
  const all = (key: string) => [params[key] ?? []].flat();
  const first = (key: string) => all(key)[0] ?? '';
  const known = (options: readonly { value: string }[], value: string) =>
    options.some((o) => o.value === value);

  const page = Number(first('page'));
  return {
    q: first('q').trim().slice(0, 100),
    category: all('category').filter((c) => c && c.length <= 100).slice(0, 20),
    level: all('level').filter((l) => LEVELS.some((known) => known === l)).slice(0, 20),
    price: known(PRICES, first('price')) ? first('price') : '',
    sort: known(SORTS, first('sort')) ? first('sort') : 'popular',
    page: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1,
  };
}

/** Builds a query string, leaving out defaults so addresses stay short. */
export function toQuery(filters: CourseFilters): string {
  const query = new URLSearchParams();
  if (filters.q) query.set('q', filters.q);
  filters.category.forEach((c) => query.append('category', c));
  filters.level.forEach((l) => query.append('level', l));
  if (filters.price) query.set('price', filters.price);
  if (filters.sort !== 'popular') query.set('sort', filters.sort);
  if (filters.page > 1) query.set('page', String(filters.page));
  return query.toString();
}
