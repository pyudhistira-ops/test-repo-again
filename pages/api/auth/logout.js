import db from '../../../lib/database';
import { extractTokenFromHeader, verifyToken } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      error: 'Method not allowed',
      allowedMethods: ['POST']
    });
  }

  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({ 
        error: 'No authorization header provided',
        code: 'NO_AUTH_HEADER'
      });
    }

    const token = extractTokenFromHeader(authHeader);
    const decoded = verifyToken(token);

    const session = await db.findSessionByToken(token);
    
    if (!session) {
      return res.status(404).json({ 
        error: 'Session not found',
        code: 'SESSION_NOT_FOUND'
      });
    }

    await db.revokeSession(session.id);

    res.status(200).json({
      success: true,
      message: 'Logout successful',
      loggedOutAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Logout error:', error);
    
    if (error.name === 'AuthenticationError') {
      return res.status(401).json({ 
        error: error.message,
        code: error.code
      });
    }

    res.status(500).json({ 
      error: 'Internal server error',
      message: 'An unexpected error occurred during logout'
    });
  }
}