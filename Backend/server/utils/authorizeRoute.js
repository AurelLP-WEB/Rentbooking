function authorizeRoute(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ message: 'Unauthorized: You need to log in.' });
    }
    next();
}

export default authorizeRoute;

