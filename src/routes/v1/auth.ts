import { Router } from 'express';

import login from '@/controllers/v1/auth/login';
import refreshToken from '@/controllers/v1/auth/refresh_token';
import logout from '@/controllers/v1/auth/logout';

import { loginSchema, refreshTokenSchema } from '@/validations/auth';
import { validate } from '@/middlewares/zodValidation';
import { validateRefreshToken } from '@/middlewares/refreshTokenValidation';
import authenticate from '@/middlewares/authenticate';

const router = Router();

router.post(
  '/login',
  validate({ body: loginSchema }),
  login,
);

router.post(
  '/refresh-token',
  validate({ body: refreshTokenSchema }),
  validateRefreshToken,
  refreshToken,
);

router.post('/logout', authenticate, logout);



export default router;
