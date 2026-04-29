import type { Request, Response, NextFunction } from 'express';
import { receiptsService } from './receipts.service';
import { buildPaginatedResponse, parsePagination } from '../../shared/utils/pagination';

class ReceiptsController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const filters = {
        item_id: req.query.item_id ? parseInt(req.query.item_id as string, 10) : undefined,
        received_by: req.query.received_by ? parseInt(req.query.received_by as string, 10) : undefined,
        quality_status: req.query.quality_status as string | undefined,
        bill_status: req.query.bill_status as string | undefined,
        date_from: req.query.date_from as string | undefined,
        date_to: req.query.date_to as string | undefined,
      };

      const { receipts, total } = await receiptsService.list(filters, pagination.page, pagination.limit);
      res.status(200).json(buildPaginatedResponse(receipts, total, pagination));
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const receipt = await receiptsService.getById(id);
      res.status(200).json(receipt);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const receipt = await receiptsService.create({
        item_id: req.body.item_id,
        quantity_received: req.body.quantity_received,
        supplier_name: req.body.supplier_name,
        challan_no: req.body.challan_no,
        quality_status: req.body.quality_status,
        bill_status: req.body.bill_status,
        receipt_date: req.body.receipt_date,
        actorId: req.user.userId,
      });
      res.status(201).json(receipt);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const receipt = await receiptsService.update(id, req.body, req.user.userId);
      res.status(200).json(receipt);
    } catch (error) {
      next(error);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      await receiptsService.delete(id, req.user.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}

export const receiptsController = new ReceiptsController();
