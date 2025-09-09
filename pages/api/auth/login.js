import db from '../../../lib/database';
import { verifyPassword, validateEmail, createSession } from '../../../lib/auth';

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 30 * 60 * 1000;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      error: 'Method not allowed',
      allowedMethods: ['POST']
    });
  }

  const { email, password, rememberMe } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({ 
        error: 'Email and password are required',
        required: ['email', 'password']
      });
    }

    const validatedEmail = validateEmail(email);

    const user = await db.findUserByEmail(validatedEmail);
    
    if (!user) {
      await db.recordLoginAttempt(validatedEmail, false, {
        reason: 'User not found',
        ipAddress: req.connection.remoteAddress
      });
      
      return res.status(401).json({ 
        error: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS'
      });
    }

    const lockStatus = await db.checkAccountLockStatus(user.id);
    if (lockStatus.isLocked) {
      return res.status(423).json({ 
        error: 'Account is temporarily locked',
        code: 'ACCOUNT_LOCKED',
        lockedUntil: lockStatus.lockedUntil,
        reason: lockStatus.reason
      });
    }

    const isValidPassword = await verifyPassword(password, user.password);

    if (!isValidPassword) {
      await db.incrementLoginAttempts(user.id);
      await db.recordLoginAttempt(validatedEmail, false, {
        reason: 'Invalid password',
        ipAddress: req.connection.remoteAddress,
        attemptNumber: user.loginAttempts + 1
      });

      const updatedUser = await db.findUserById(user.id);
      const remainingAttempts = MAX_LOGIN_ATTEMPTS - updatedUser.loginAttempts;
      
      if (remainingAttempts <= 0) {
        return res.status(423).json({ 
          error: 'Account has been locked due to too many failed attempts',
          code: 'ACCOUNT_LOCKED',
          lockedFor: LOCKOUT_DURATION / 1000
        });
      }

      return res.status(401).json({ 
        error: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS',
        remainingAttempts
      });
    }

    if (!user.isActive) {
      return res.status(403).json({ 
        error: 'Account is deactivated',
        code: 'ACCOUNT_DEACTIVATED'
      });
    }

    await db.resetLoginAttempts(user.id);

    const sessionMetadata = {
      userAgent: req.headers['user-agent'],
      ipAddress: req.connection.remoteAddress,
      rememberMe: Boolean(rememberMe)
    };

    const session = await createSession(user.id, user.email, sessionMetadata);
    await db.createSession(session);

    await db.recordLoginAttempt(validatedEmail, true, {
      ipAddress: req.connection.remoteAddress,
      sessionId: session.id
    });

    const { password: _, ...userWithoutPassword } = user;

    res.status(200).json({
      success: true,
      message: 'Login successful',
      user: userWithoutPassword,
      token: session.token,
      expiresAt: session.expiresAt
    });

  } catch (error) {
    console.error('Login error:', error);
    
    if (error.name === 'AuthenticationError') {
      return res.status(400).json({ 
        error: error.message,
        code: error.code
      });
    }

    res.status(500).json({ 
      error: 'Internal server error',
      message: 'An unexpected error occurred during login'
    });
  }
}