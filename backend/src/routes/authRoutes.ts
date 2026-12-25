import { Router } from 'express';
import * as authController from '../controllers/authController';
import { validate } from '../middleware/validation';
import { authenticate, authorize } from '../middleware/auth';
import { UserRole } from '../types';
import Joi from 'joi';

const router = Router();

// role and company_id are deliberately absent: validate() strips unknown keys,
// so public sign-up cannot choose either.
const registerSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
  first_name: Joi.string().required(),
  last_name: Joi.string().required(),
  // The registration form sends '' when the optional phone field is left blank.
  phone: Joi.string().empty('').optional(),
});

const createStaffSchema = registerSchema.keys({
  role: Joi.string()
    .valid(UserRole.DRIVER, UserRole.OPERATIONS, UserRole.ADMIN)
    .required(),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().required(),
});

router.post('/register', validate(registerSchema), authController.register);

router.post(
  '/staff',
  authenticate,
  authorize(UserRole.ADMIN),
  validate(createStaffSchema),
  authController.createStaff
);

router.post('/login', validate(loginSchema), authController.login);

router.post('/refresh-token', validate(refreshTokenSchema), authController.refreshToken);

router.post('/logout', authController.logout);

router.get('/profile', authenticate, authController.getProfile);

export default router;
