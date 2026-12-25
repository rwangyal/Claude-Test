import { Request, Response } from 'express';
import { AuthRequest } from '../types';
import authService from '../services/authService';
import { asyncHandler } from '../middleware/errorHandler';
import logger from '../utils/logger';

export const register = asyncHandler(async (req: Request, res: Response) => {
  logger.info('User registration attempt:', { email: req.body.email });

  const result = await authService.register(req.body);

  logger.info('User registered successfully:', { user_id: result.user.user_id });

  res.status(201).json({
    success: true,
    data: result,
    message: 'Registration successful',
  });
});

export const createStaff = asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = await authService.createStaff(req.body);

  logger.info('Staff account created:', {
    user_id: user.user_id,
    role: user.role,
    created_by: req.user?.user_id,
  });

  res.status(201).json({
    success: true,
    data: { user },
    message: 'Staff account created',
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  logger.info('User login attempt:', { email: req.body.email });

  const result = await authService.login(req.body);

  logger.info('User logged in successfully:', { user_id: result.user.user_id });

  res.json({
    success: true,
    data: result,
    message: 'Login successful',
  });
});

export const refreshToken = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    res.status(400).json({
      success: false,
      error: 'Refresh token is required',
    });
    return;
  }

  const tokens = await authService.refreshToken(refreshToken);

  res.json({
    success: true,
    data: { tokens },
    message: 'Token refreshed successfully',
  });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (refreshToken) {
    await authService.logout(refreshToken);
  }

  logger.info('User logged out:', { user_id: (req as AuthRequest).user?.user_id });

  res.json({
    success: true,
    message: 'Logout successful',
  });
});

export const getProfile = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: 'Not authenticated',
    });
    return;
  }

  const user = await authService.getUserById(req.user.user_id);

  if (!user) {
    res.status(404).json({
      success: false,
      error: 'User not found',
    });
    return;
  }

  res.json({
    success: true,
    data: { user },
  });
});
