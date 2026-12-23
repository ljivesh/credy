import { PrismaClient } from '@credy/db';
import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  const queryRaw = vi.fn();
  let controller: HealthController;

  beforeEach(async () => {
    queryRaw.mockReset();
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaClient, useValue: { $queryRaw: queryRaw } }],
    }).compile();
    controller = moduleRef.get(HealthController);
  });

  it('reports ok without touching the database', () => {
    expect(controller.check()).toEqual({ status: 'ok' });
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('reports ok when the database answers', async () => {
    queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    await expect(controller.checkDatabase()).resolves.toEqual({ status: 'ok' });
  });

  it('throws 503 when the database query fails', async () => {
    queryRaw.mockRejectedValue(new Error('connection refused'));
    await expect(controller.checkDatabase()).rejects.toBeInstanceOf(
      ServiceUnavailableException
    );
  });
});
