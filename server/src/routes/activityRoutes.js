import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { getActivities } from '../controllers/dashboardController.js';

const router = Router();

router.get('/', protect, getActivities);

export default router;
