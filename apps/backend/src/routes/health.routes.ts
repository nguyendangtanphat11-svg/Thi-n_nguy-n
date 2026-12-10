import type { HealthResponse } from '@community-connect/api-contracts';
import { Router } from 'express';
import { checkDatabaseConnection } from '../config/database.js';

export const healthRouter = Router();

healthRouter.get('/health', (_request, response) => {
  const revision = process.env.RENDER_GIT_COMMIT;
  if (revision && /^[a-f0-9]{40}$/i.test(revision)) {
    response.set('X-Deployment-Commit', revision);
  }
  const health: HealthResponse = {
    status: 'ok',
    service: 'community-connect-backend',
  };

  response.set('Cache-Control', 'no-store').status(200).json(health);
});

healthRouter.get('/health/database', async (_request, response) => {
  const connected = await checkDatabaseConnection();
  response.set('Cache-Control', 'no-store');

  if (connected) {
    response.status(200).json({ status: 'ok', database: 'connected' });
    return;
  }

  response.status(503).json({ status: 'error', database: 'unavailable' });
});
