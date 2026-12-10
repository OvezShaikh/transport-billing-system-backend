export function authorizeRoles(...allowedRoles) {
  const allowed = new Set(allowedRoles.map((role) => String(role).toLowerCase()));

  return (req, res, next) => {
    const role = String(req.user?.role || '').toLowerCase();
    if (!role || !allowed.has(role)) {
      return res.status(403).json({ message: 'You do not have permission to perform this action.' });
    }
    next();
  };
}
