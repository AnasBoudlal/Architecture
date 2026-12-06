import { Router } from 'express';
import { WebhookController } from '../controllers/WebhookController';
import {
  webhookRepository,
  webhookDispatcher,
  jobQueue,
  userRepository,
} from '../../infrastructure/repositories/SharedUserRepository';
import { authenticate } from '../middleware/authenticate';
import { createRequireActiveUser } from '../middleware/requireActiveUser';
import { resolveTenant } from '../middleware/resolveTenant';
import { authorizeAdmin } from '../middleware/authorize';

const router = Router();
const webhookController = new WebhookController(
  webhookRepository,
  webhookDispatcher,
  jobQueue
);

const requireActiveUser = createRequireActiveUser(userRepository);

router.get('/', authenticate, requireActiveUser, resolveTenant, authorizeAdmin, webhookController.list);
router.post('/', authenticate, requireActiveUser, resolveTenant, authorizeAdmin, webhookController.create);
router.get('/:id', authenticate, requireActiveUser, resolveTenant, authorizeAdmin, webhookController.getById);
router.delete('/:id', authenticate, requireActiveUser, resolveTenant, authorizeAdmin, webhookController.delete);
router.post('/:id/test', authenticate, requireActiveUser, resolveTenant, authorizeAdmin, webhookController.testPing);
router.get('/:id/deliveries', authenticate, requireActiveUser, resolveTenant, authorizeAdmin, webhookController.listDeliveries);
router.post('/deliveries/:deliveryId/replay', authenticate, requireActiveUser, resolveTenant, authorizeAdmin, webhookController.replayDelivery);

export { router as webhookRoutes };
