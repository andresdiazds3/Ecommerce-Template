import { z } from 'zod';

export const myOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const orderIdParamSchema = z.object({
  id: z.string().uuid('ID de pedido inválido'),
});

export type MyOrdersQueryDto = z.infer<typeof myOrdersQuerySchema>;
