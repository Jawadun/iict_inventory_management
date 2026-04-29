import { auditRepository } from './audit.repository';
import { NotFoundError } from '../../shared/errors/AppError';

interface ListFilters {
  user_id?: number;
  action?: string;
  table_name?: string;
  record_id?: number;
  date_from?: string;
  date_to?: string;
}

interface PublicAuditLog {
  id: number;
  user_id: number | null;
  user_name: string | null;
  action: string;
  table_name: string | null;
  record_id: number | null;
  details: string | null;
  created_at: Date;
}

class AuditService {
  async list(
    filters: ListFilters,
    page: number,
    limit: number
  ): Promise<{ logs: PublicAuditLog[]; total: number }> {
    const offset = (page - 1) * limit;
    const result = await auditRepository.list(filters, limit, offset);
    return { logs: result.rows, total: result.total };
  }

  async getById(id: number): Promise<PublicAuditLog> {
    const log = await auditRepository.findById(id);
    if (!log) {
      throw new NotFoundError('Audit log entry not found');
    }
    return log;
  }
}

export const auditService = new AuditService();
