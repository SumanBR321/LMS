import { z } from 'zod';

export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const pageOf = ({ page, pageSize }: z.infer<typeof pageSchema>) => ({
  skip: (page - 1) * pageSize,
  take: pageSize,
});
