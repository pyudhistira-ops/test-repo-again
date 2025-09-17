import { v4 as uuidv4 } from 'uuid';

class InMemoryDatabase {
  constructor() {
    this.users = new Map();
    this.sessions = new Map();
    this.analytics = new Map();
    this.resetCounters();
  }

  resetCounters() {
    this.counters = {
      totalRequests: 0,
      successfulLogins: 0,
      failedLogins: 0,
      signups: 0,
      activeUsers: new Set()
    };
  }

  async createUser(userData) {
    const userId = uuidv4();
    const user = {
      id: userId,
      ...userData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isActive: true,
      emailVerified: false,
      lastLogin: null,
      loginAttempts: 0,
      lockedUntil: null
    };
    
    this.users.set(userId, user);
    this.counters.signups++;
    
    return user;
  }

  async findUserByEmail(email) {
    for (const [userId, user] of this.users.entries()) {
      if (user.email === email.toLowerCase()) {
        return user;
      }
    }
    return null;
  }

  async findUserById(userId) {
    return this.users.get(userId) || null;
  }

  async updateUser(userId, updates) {
    const user = this.users.get(userId);
    if (!user) {
      throw new Error('User not found');
    }
    
    const updatedUser = {
      ...user,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    
    this.users.set(userId, updatedUser);
    return updatedUser;
  }

  async deleteUser(userId) {
    const user = this.users.get(userId);
    if (!user) {
      throw new Error('User not found');
    }
    
    this.users.delete(userId);
    this.sessions.forEach((session, sessionId) => {
      if (session.userId === userId) {
        this.sessions.delete(sessionId);
      }
    });
    
    return { success: true, deletedUser: user };
  }

  async createSession(sessionData) {
    const sessionId = uuidv4();
    const session = {
      id: sessionId,
      ...sessionData,
      isActive: true
    };
    
    this.sessions.set(sessionId, session);
    this.counters.activeUsers.add(sessionData.userId);
    
    return session;
  }

  async findSessionByToken(token) {
    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.token === token && session.isActive) {
        return session;
      }
    }
    return null;
  }

  async revokeSession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }
    
    session.isActive = false;
    session.revokedAt = new Date().toISOString();
    this.sessions.set(sessionId, session);
    
    return session;
  }

  async recordLoginAttempt(email, success, metadata = {}) {
    const attemptId = uuidv4();
    const attempt = {
      id: attemptId,
      email,
      success,
      timestamp: new Date().toISOString(),
      metadata
    };
    
    if (success) {
      this.counters.successfulLogins++;
    } else {
      this.counters.failedLogins++;
    }
    
    if (!this.analytics.has('loginAttempts')) {
      this.analytics.set('loginAttempts', []);
    }
    
    const attempts = this.analytics.get('loginAttempts');
    attempts.push(attempt);
    
    if (attempts.length > 1000) {
      attempts.shift();
    }
    
    return attempt;
  }

  async getAnalytics() {
    const now = new Date();
    const activeSessionsCount = Array.from(this.sessions.values())
      .filter(session => session.isActive).length;
    
    return {
      users: {
        total: this.users.size,
        active: Array.from(this.users.values()).filter(u => u.isActive).length,
        verified: Array.from(this.users.values()).filter(u => u.emailVerified).length
      },
      sessions: {
        total: this.sessions.size,
        active: activeSessionsCount
      },
      counters: {
        ...this.counters,
        activeUsers: this.counters.activeUsers.size
      },
      timestamp: now.toISOString()
    };
  }

  async checkAccountLockStatus(userId) {
    const user = this.users.get(userId);
    if (!user) {
      return { isLocked: false };
    }
    
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      return {
        isLocked: true,
        lockedUntil: user.lockedUntil,
        reason: 'Too many failed login attempts'
      };
    }
    
    return { isLocked: false };
  }

  async incrementLoginAttempts(userId) {
    const user = this.users.get(userId);
    if (!user) {
      throw new Error('User not found');
    }
    
    user.loginAttempts = (user.loginAttempts || 0) + 1;
    
    if (user.loginAttempts >= 5) {
      user.lockedUntil = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    }
    
    this.users.set(userId, user);
    return user;
  }

  async resetLoginAttempts(userId) {
    const user = this.users.get(userId);
    if (!user) {
      throw new Error('User not found');
    }
    
    user.loginAttempts = 0;
    user.lockedUntil = null;
    user.lastLogin = new Date().toISOString();
    
    this.users.set(userId, user);
    return user;
  }

  async getAllUsers(limit = 100, offset = 0) {
    const allUsers = Array.from(this.users.values());
    return allUsers.slice(offset, offset + limit);
  }

  async searchUsers(query) {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.users.values()).filter(user => 
      user.email.toLowerCase().includes(lowerQuery) ||
      user.name?.toLowerCase().includes(lowerQuery)
    );
  }
}

const db = new InMemoryDatabase();

export default db;