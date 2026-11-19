import { Router, type Request, type Response } from 'express';
import { productStatsQuery, type ProductStatsQuery } from '@riad/shared';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { sendResponse } from '../../utils/sendResponse';
import { getOverview } from './analytics.service';
import { getProductStats } from './productStats.service';

export const analyticsRouter = Router();
analyticsRouter.use(requireAuth);

/** One aggregated payload for the whole Overview screen. */
analyticsRouter.get('/overview', async (_req, res) => {
  sendResponse(res, await getOverview());
});

/** Views, unique visitors, clicks and enquiries per product over the last N days. */
analyticsRouter.get('/products', validateRequest({ query: productStatsQuery }), async (req: Request, res: Response) => {
  sendResponse(res, await getProductStats(req.validated.query as ProductStatsQuery));
});
