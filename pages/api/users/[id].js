import db from '../../../lib/database';
import { extractTokenFromHeader, verifyToken } from '../../../lib/auth';

export default async function handler(req, res) {
  const { id } = req.query;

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

    switch (req.method) {
      case 'GET':
        return handleGet(id, decoded, res);
      
      case 'PUT':
        return handleUpdate(id, decoded, req.body, res);
      
      case 'DELETE':
        return handleDelete(id, decoded, res);
      
      default:
        return res.status(405).json({ 
          error: 'Method not allowed',
          allowedMethods: ['GET', 'PUT', 'DELETE']
        });
    }
  } catch (error) {
    console.error('User API error:', error);
    
    if (error.name === 'AuthenticationError') {
      return res.status(401).json({ 
        error: error.message,
        code: error.code
      });
    }

    res.status(500).json({ 
      error: 'Internal server error',
      message: 'An unexpected error occurred'
    });
  }
}

async function handleGet(userId, decoded, res) {
  if (userId !== decoded.userId && !decoded.isAdmin) {
    return res.status(403).json({ 
      error: 'Access denied',
      code: 'FORBIDDEN'
    });
  }

  const user = await db.findUserById(userId);
  
  if (!user) {
    return res.status(404).json({ 
      error: 'User not found',
      code: 'USER_NOT_FOUND'
    });
  }

  const { password, ...userWithoutPassword } = user;
  
  res.status(200).json({
    success: true,
    user: userWithoutPassword
  });
}

async function handleUpdate(userId, decoded, updates, res) {
  if (userId !== decoded.userId && !decoded.isAdmin) {
    return res.status(403).json({ 
      error: 'Access denied',
      code: 'FORBIDDEN'
    });
  }

  const allowedUpdates = ['name', 'email', 'bio', 'avatar', 'preferences'];
  const filteredUpdates = {};
  
  for (const key of allowedUpdates) {
    if (updates[key] !== undefined) {
      filteredUpdates[key] = updates[key];
    }
  }

  if (Object.keys(filteredUpdates).length === 0) {
    return res.status(400).json({ 
      error: 'No valid updates provided',
      allowedFields: allowedUpdates
    });
  }

  try {
    const updatedUser = await db.updateUser(userId, filteredUpdates);
    const { password, ...userWithoutPassword } = updatedUser;
    
    res.status(200).json({
      success: true,
      message: 'User updated successfully',
      user: userWithoutPassword
    });
  } catch (error) {
    if (error.message === 'User not found') {
      return res.status(404).json({ 
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }
    throw error;
  }
}

async function handleDelete(userId, decoded, res) {
  if (userId !== decoded.userId && !decoded.isAdmin) {
    return res.status(403).json({ 
      error: 'Access denied',
      code: 'FORBIDDEN'
    });
  }

  try {
    const result = await db.deleteUser(userId);
    
    res.status(200).json({
      success: true,
      message: 'User deleted successfully',
      deletedAt: new Date().toISOString()
    });
  } catch (error) {
    if (error.message === 'User not found') {
      return res.status(404).json({ 
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }
    throw error;
  }
}