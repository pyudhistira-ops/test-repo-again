import db from '../../../lib/database';
import { hashPassword, validateEmail, validatePasswordStrength, createSession } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      error: 'Method not allowed',
      allowedMethods: ['POST']
    });
  }

  const { email, password, name, acceptTerms } = req.body;

  try {
    if (!email || !password || !name) {
      return res.status(400).json({ 
        error: 'Missing required fields',
        required: ['email', 'password', 'name']
      });
    }

    if (!acceptTerms) {
      return res.status(400).json({ 
        error: 'You must accept the terms and conditions'
      });
    }

    const validatedEmail = validateEmail(email);
    
    validatePasswordStrength(password);

    const existingUser = await db.findUserByEmail(validatedEmail);
    if (existingUser) {
      return res.status(409).json({ 
        error: 'User already exists',
        code: 'USER_EXISTS'
      });
    }

    const hashedPassword = await hashPassword(password);

    const newUser = await db.createUser({
      email: validatedEmail,
      password: hashedPassword,
      name: name.trim(),
      acceptedTermsAt: new Date().toISOString()
    });

    const session = await createSession(newUser.id, newUser.email, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.connection.remoteAddress
    });

    await db.createSession(session);

    const { password: _, ...userWithoutPassword } = newUser;

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      user: userWithoutPassword,
      token: session.token
    });

  } catch (error) {
    console.error('Signup error:', error);
    
    if (error.name === 'AuthenticationError') {
      return res.status(400).json({ 
        error: error.message,
        code: error.code
      });
    }

    res.status(500).json({ 
      error: 'Internal server error',
      message: 'An unexpected error occurred during signup'
    });
  }
}