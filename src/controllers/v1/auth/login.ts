import { logger } from '@/lib/winston';
import User from '@/models/user';
import Admin from '@/models/admin';
import SuperAdmin from '@/models/superadmin';
import Token from '@/models/token';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import config from '@/config';
import type { Request, Response } from 'express';

interface UnifiedLoginRequestBody {
  email: string;
  password: string;
}

interface LoginResult {
  success: boolean;
  userType: 'user' | 'admin' | 'superadmin' | null;
  userData: any;
  message?: string;
}

const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body as UnifiedLoginRequestBody;

  try {
    // First, try to find user
    let loginResult: LoginResult = await tryUserLogin(email, password);
    
    // If user login failed, try admin login
    if (!loginResult.success) {
      loginResult = await tryAdminLogin(email, password);
    }
    
    // If admin login failed, try super admin login
    if (!loginResult.success) {
      loginResult = await trySuperAdminLogin(email, password);
    }

    // If both failed, return error
    if (!loginResult.success) {
      res.status(401).json({
        code: 'InvalidCredentials',
        message: 'Invalid email or password',
      });
      return;
    }

    // Generate JWT tokens based on user type
    const tokenPayload = {
      [loginResult.userType === 'admin' ? 'adminId' : 
       loginResult.userType === 'superadmin' ? 'superAdminId' : 'userId']: loginResult.userData._id,
      email: loginResult.userData.email,
      type: loginResult.userType,
    };

    const accessToken = jwt.sign(
      tokenPayload,
      config.JWT_ACCESS_SECRET,
      { expiresIn: config.ACCESS_TOKEN_EXPIRY }
    );

    const refreshToken = jwt.sign(
      tokenPayload,
      config.JWT_REFRESH_SECRET,
      { expiresIn: config.REFRESH_TOKEN_EXPIRY }
    );

    // Store refresh token in database
    await Token.create({
      userId: loginResult.userData._id,
      token: refreshToken,
    });

    // Set refresh token as HTTP-only cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: config.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    // Set access token as HTTP-only cookie
    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: config.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    });

    // Remove password from response
    const { password: _, ...userResponse } = loginResult.userData;

    res.status(200).json({
      message: `${loginResult.userType} login successful`,
      user: userResponse,
      userType: loginResult.userType,
      accessToken, // Still return in response for flexibility
    });

    logger.info('Login successful', {
      userId: loginResult.userData._id,
      email: loginResult.userData.email,
      userType: loginResult.userType,
    });

  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Login error', {
      error: err,
      email: email,
    });
  }
};

// Helper function to try user login
const tryUserLogin = async (email: string, password: string): Promise<LoginResult> => {
  try {
    const user = await User.findOne({ email, isDeleted: false })
      .select('+password')
      .populate('refAdmin', 'name email company')
      .lean()
      .exec();

    if (!user) {
      return { success: false, userType: null, userData: null };
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return { success: false, userType: null, userData: null };
    }

    return {
      success: true,
      userType: 'user',
      userData: user,
    };
  } catch (error) {
    logger.error('User login attempt failed', { error, email });
    return { success: false, userType: null, userData: null };
  }
};

// Helper function to try admin login
const tryAdminLogin = async (email: string, password: string): Promise<LoginResult> => {
  try {
    const admin = await Admin.findOne({ email, isDeleted: false })
      .select('+password')
      .lean()
      .exec();

    if (!admin) {
      return { success: false, userType: null, userData: null };
    }

    const passwordMatch = await bcrypt.compare(password, admin.password);
    if (!passwordMatch) {
      return { success: false, userType: null, userData: null };
    }

    return {
      success: true,
      userType: 'admin',
      userData: admin,
    };
  } catch (error) {
    logger.error('Admin login attempt failed', { error, email });
    return { success: false, userType: null, userData: null };
  }
};

// Helper function to try super admin login
const trySuperAdminLogin = async (email: string, password: string): Promise<LoginResult> => {
  try {
    const superAdmin = await SuperAdmin.findOne({ 
      email, 
      isActive: true,
      isDeleted: { $ne: true } 
    })
      .select('+password')
      .lean()
      .exec();

    if (!superAdmin) {
      return { success: false, userType: null, userData: null };
    }

    const passwordMatch = await bcrypt.compare(password, superAdmin.password);
    if (!passwordMatch) {
      return { success: false, userType: null, userData: null };
    }

    return {
      success: true,
      userType: 'superadmin',
      userData: superAdmin,
    };
  } catch (error) {
    logger.error('Super admin login attempt failed', { error, email });
    return { success: false, userType: null, userData: null };
  }
};

export default login;
