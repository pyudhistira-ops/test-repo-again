import db from '../../lib/database';
import { extractTokenFromHeader, verifyToken } from '../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ 
      error: 'Method not allowed',
      allowedMethods: ['GET']
    });
  }

  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({ 
        error: 'Authentication required',
        code: 'NO_AUTH'
      });
    }

    const token = extractTokenFromHeader(authHeader);
    const decoded = verifyToken(token);

    const analytics = await db.getAnalytics();

    res.status(200).json({
      success: true,
      ...analytics,
      requestedBy: decoded.email,
      requestedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Analytics API error:', error);
    
    if (error.name === 'AuthenticationError') {
      return res.status(401).json({ 
        error: error.message,
        code: error.code
      });
    }

    res.status(500).json({ 
      error: 'Internal server error',
      message: 'Failed to fetch analytics data'
    });
  }
}