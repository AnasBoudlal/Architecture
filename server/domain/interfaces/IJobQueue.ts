export interface IJobQueue {
  enqueue(type: string, payload: Record<string, unknown>, options?: { runAt?: Date; maxAttempts?: number }): Promise<unknown> | unknown;
}
