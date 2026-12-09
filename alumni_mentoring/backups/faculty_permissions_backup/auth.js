import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { db, hasFacultyPermission } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'college_mentoring_super_secret_jwt_key_2026';

export function hashPassword(plainPassword) {
  return bcrypt.hashSync(plainPassword, 10);
}

export function comparePassword(plainPassword, hashedPassword) {
  return bcrypt.compareSync(plainPassword, hashedPassword);
}

export function generateToken(user, department = null) {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      department: department || user.department || null
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decodedUser) => {
    if (err) {
      return res.status(403).json({ error: 'Session expired or invalid token. Please log in again.' });
    }
    
    // Always fetch fresh status and faculty department from DB for security
    const liveUser = db.prepare('SELECT id, name, email, role, status, avatar FROM users WHERE id = ?').get(decodedUser.id);
    if (!liveUser) {
      return res.status(401).json({ error: 'User account no longer exists.' });
    }
    if (liveUser.status === 'suspended') {
      return res.status(403).json({ error: 'Account suspended. Contact college administrator.' });
    }

    req.user = liveUser;

    if (liveUser.role === 'faculty') {
      const facProfile = db.prepare('SELECT department, designation, approval_status FROM faculty_profiles WHERE user_id = ?').get(liveUser.id);
      req.user.department = facProfile ? facProfile.department : null;
      req.user.designation = facProfile ? facProfile.designation : null;
      req.user.facultyApprovalStatus = facProfile ? facProfile.approval_status : 'approved';
    }

    next();
  });
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        error: `Access denied. Requires one of roles: ${allowedRoles.join(', ')}` 
      });
    }
    next();
  };
}

// Enforces granular faculty permission (or full access for admin)
export function requireFacultyPermission(permissionKey) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    // Admins bypass granular faculty checks
    if (req.user.role === 'admin') {
      return next();
    }

    if (req.user.role !== 'faculty') {
      return res.status(403).json({ error: 'Access restricted to authorized faculty members.' });
    }

    // Check if faculty has the required permission
    const granted = hasFacultyPermission(req.user.id, permissionKey);
    if (!granted) {
      return res.status(403).json({ 
        error: `Permission denied: Your faculty account lacks the '${permissionKey}' privilege. Contact administrator to request access.` 
      });
    }

    next();
  };
}
