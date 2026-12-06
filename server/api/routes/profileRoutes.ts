import { Router } from 'express';
import { ProfileController } from '../controllers/ProfileController';
import { MeController } from '../controllers/MeController';
import {
  userRepository,
  sharedAuthService,
  sharedProfileService,
} from '../../infrastructure/repositories/SharedUserRepository';
import { authenticate } from '../middleware/authenticate';
import { createRequireActiveUser } from '../middleware/requireActiveUser';
import { resolveTenant } from '../middleware/resolveTenant';

const router = Router();

const profileController = new ProfileController(sharedProfileService, sharedAuthService);
const meController = new MeController(sharedProfileService);

// See `userRoutes.ts`: `authenticate` proves the token signature, but only
// `requireActiveUser` proves the account still exists and is active. Profile
// self-service must enforce both, otherwise a deactivated user could keep
// reading/updating their profile until the JWT expires.
const requireActiveUser = createRequireActiveUser(userRepository);

router.get('/', authenticate, requireActiveUser, resolveTenant, profileController.getProfile);
router.put('/', authenticate, requireActiveUser, resolveTenant, profileController.updateProfile);
router.put('/password', authenticate, requireActiveUser, resolveTenant, profileController.changePassword);
router.delete('/', authenticate, requireActiveUser, resolveTenant, profileController.deleteAccount);

// GDPR Compliance aliases (reusing the same wired MeController without dynamic route import)
router.get('/export', authenticate, requireActiveUser, resolveTenant, meController.exportData);
router.delete('/purge', authenticate, requireActiveUser, resolveTenant, meController.purgeAccount);

export { router as profileRoutes };
