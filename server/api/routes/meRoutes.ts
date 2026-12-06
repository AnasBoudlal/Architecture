import { Router } from 'express';
import { MeController } from '../controllers/MeController';
import {
  userRepository,
  sharedProfileService,
} from '../../infrastructure/repositories/SharedUserRepository';
import { authenticate } from '../middleware/authenticate';
import { createRequireActiveUser } from '../middleware/requireActiveUser';
import { resolveTenant } from '../middleware/resolveTenant';

const router = Router();

const meController = new MeController(sharedProfileService);
const requireActiveUser = createRequireActiveUser(userRepository);

// GDPR Compliance endpoints
router.get('/export', authenticate, requireActiveUser, resolveTenant, meController.exportData);
router.delete('/purge', authenticate, requireActiveUser, resolveTenant, meController.purgeAccount);

// CSRF token retrieval helper
router.get('/csrf', meController.getCsrf);

export { router as meRoutes };
