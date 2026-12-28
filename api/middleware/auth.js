export function requireAuth(req, res, next) {
  const token = req.cookies.admin_token;
  if (token === 'authenticated') {
    return next();
  }
  return res.status(401).json({
    success: false,
    error: {
      code: 'UNAUTHORIZED',
      message: 'Authentication required'
    }
  });
}
