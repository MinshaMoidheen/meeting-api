import { z } from 'zod';

export const dashboardQuerySchema = z.object({
  period: z
    .enum(['7d', '30d', '90d', 'custom'])
    .optional()
    .default('30d')
    .describe('Time period for dashboard data'),
  startDate: z
    .string()
    .optional()
    .refine((val) => {
      if (!val) return true;
      return !isNaN(Date.parse(val));
    }, 'Invalid start date format')
    .describe('Start date for custom period (YYYY-MM-DD format)'),
  endDate: z
    .string()
    .optional()
    .refine((val) => {
      if (!val) return true;
      return !isNaN(Date.parse(val));
    }, 'Invalid end date format')
    .describe('End date for custom period (YYYY-MM-DD format)'),
}).refine(
  (data) => {
    if (data.period === 'custom') {
      return data.startDate && data.endDate;
    }
    return true;
  },
  {
    message: 'Start date and end date are required when period is custom',
    path: ['startDate', 'endDate']
  }
).refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return new Date(data.startDate) <= new Date(data.endDate);
    }
    return true;
  },
  {
    message: 'Start date must be before or equal to end date',
    path: ['startDate']
  }
);

export const dashboardStatsQuerySchema = z.object({
  startDate: z
    .string()
    .optional()
    .refine((val) => {
      if (!val) return true;
      return !isNaN(Date.parse(val));
    }, 'Invalid start date format'),
  endDate: z
    .string()
    .optional()
    .refine((val) => {
      if (!val) return true;
      return !isNaN(Date.parse(val));
    }, 'Invalid end date format'),
  groupBy: z
    .enum(['day', 'week', 'month'])
    .optional()
    .default('month')
    .describe('Group data by day, week, or month'),
  limit: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : 50)
    .refine((val) => val >= 1 && val <= 100, 'Limit must be between 1 and 100'),
  offset: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : 0)
    .refine((val) => val >= 0, 'Offset must be a positive integer')
});

export const dashboardExportQuerySchema = z.object({
  format: z
    .enum(['pdf', 'excel', 'csv'])
    .optional()
    .default('pdf')
    .describe('Export format'),
  startDate: z
    .string()
    .optional()
    .refine((val) => {
      if (!val) return true;
      return !isNaN(Date.parse(val));
    }, 'Invalid start date format'),
  endDate: z
    .string()
    .optional()
    .refine((val) => {
      if (!val) return true;
      return !isNaN(Date.parse(val));
    }, 'Invalid end date format'),
  includeCharts: z
    .string()
    .optional()
    .transform((val) => val === 'true')
    .describe('Include charts in export'),
  includeDetails: z
    .string()
    .optional()
    .transform((val) => val === 'true')
    .describe('Include detailed data in export')
});

export type DashboardQueryInput = z.infer<typeof dashboardQuerySchema>;
export type DashboardStatsQueryInput = z.infer<typeof dashboardStatsQuerySchema>;
export type DashboardExportQueryInput = z.infer<typeof dashboardExportQuerySchema>;
