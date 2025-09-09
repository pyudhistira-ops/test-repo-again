import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const TOKEN_EXPIRY = '7d';

export class AuthenticationError extends Error {
  constructor(message, code = 'AUTH_ERROR') {
    super(message);
    this.name = 'AuthenticationError';
    this.code = code;
  }
}

export const hashPassword = async (password) => {
  if (!password || password.length < 8) {
    throw new AuthenticationError('Password must be at least 8 characters', 'INVALID_PASSWORD');
  }
  
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

export const verifyPassword = async (password, hashedPassword) => {
  try {
    return await bcrypt.compare(password, hashedPassword);
  } catch (error) {
    throw new AuthenticationError('Password verification failed', 'VERIFICATION_FAILED');
  }
};

export const generateToken = (userId, email) => {
  if (!userId || !email) {
    throw new AuthenticationError('Invalid user data for token generation', 'INVALID_USER_DATA');
  }
  
  return jwt.sign(
    { userId, email, timestamp: Date.now() },
    JWT_SECRET,
    { expiresIn: TOKEN_EXPIRY }
  );
};

export const verifyToken = (token) => {
  try {
    if (!token) {
      throw new AuthenticationError('No token provided', 'NO_TOKEN');
    }
    
    const decoded = jwt.verify(token, JWT_SECRET);
    
    if (!decoded.userId || !decoded.email) {
      throw new AuthenticationError('Invalid token structure', 'INVALID_TOKEN');
    }
    
    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AuthenticationError('Token has expired', 'TOKEN_EXPIRED');
    }
    if (error.name === 'JsonWebTokenError') {
      throw new AuthenticationError('Invalid token', 'INVALID_TOKEN');
    }
    throw error;
  }
};

export const extractTokenFromHeader = (authHeader) => {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AuthenticationError('Invalid authorization header', 'INVALID_HEADER');
  }
  
  return authHeader.substring(7);
};

export const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  
  if (!email || !emailRegex.test(email)) {
    throw new AuthenticationError('Invalid email format', 'INVALID_EMAIL');
  }
  
  return email.toLowerCase().trim();
};

export const validatePasswordStrength = (password) => {
  const errors = [];
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  if (!/[!@#$%^&*]/.test(password)) {
    errors.push('Password must contain at least one special character (!@#$%^&*)');
  }
  
  if (errors.length > 0) {
    throw new AuthenticationError(errors.join(', '), 'WEAK_PASSWORD');
  }
  
  return true;
};

export const createSession = async (userId, email, metadata = {}) => {
  const token = generateToken(userId, email);
  const sessionData = {
    userId,
    email,
    token,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    metadata: {
      userAgent: metadata.userAgent || 'unknown',
      ipAddress: metadata.ipAddress || 'unknown',
      ...metadata
    }
  };
  
  return sessionData;
};

export const revokeSession = async (token) => {
  const decoded = verifyToken(token);
  
  return {
    revoked: true,
    userId: decoded.userId,
    revokedAt: new Date().toISOString()
  };
};