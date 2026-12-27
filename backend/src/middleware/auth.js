import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Authentication required' });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id).select('-verificationCodeHash -verificationCodeExpires');
    if (!user || !user.isVerified) return res.status(401).json({ message: 'Account is not verified' });
    const tokenVersion = Number.isInteger(payload.sessionVersion) ? payload.sessionVersion : 0;
    if (tokenVersion !== (user.sessionVersion ?? 0)) {
      return res.status(401).json({ message: 'This session has been signed out. Please log in again.' });
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session' });
  }
}
