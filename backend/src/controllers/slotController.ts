import { Request, Response } from 'express';
import slotService from '../services/slotService';
import { asyncHandler } from '../middleware/errorHandler';

export const listSlots = asyncHandler(async (req: Request, res: Response) => {
  const slots = await slotService.listSlots(req.query);

  res.json({
    success: true,
    data: { slots },
  });
});
