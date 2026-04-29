import type { TransactionClient } from '../../config/database';
import { beginTransaction } from '../../config/database';

class TransactionManager {
  async execute<T>(fn: (client: TransactionClient) => Promise<T>): Promise<T> {
    const client = await beginTransaction();

    try {
      const result = await fn(client);
      await client.commit();
      return result;
    } catch (error) {
      await client.rollback();
      throw error;
    } finally {
      client.release();
    }
  }
}

export const transactionManager = new TransactionManager();
