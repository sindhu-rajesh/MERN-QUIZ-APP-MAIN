const jwt = require("jsonwebtoken")
const User = require("../models/User")

const authMiddleware = async (req, res, next) => {
  try {
    // Get token from Authorization header
    const authHeader = req.header("Authorization")
    
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "No token provided, authorization denied",
      })
    }

    const token = authHeader.replace("Bearer ", "")

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "No token provided, authorization denied",
      })
    }

    // Verify JWT_SECRET exists
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET environment variable is not set")
      return res.status(500).json({
        success: false,
        message: "Server configuration error",
      })
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    
    // Find user and exclude password
    const user = await User.findById(decoded.id).select("-password")

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found, token invalid",
      })
    }

    // Attach user to request
    req.user = user
    next()
  } catch (error) {
    console.error("Auth middleware error:", error)
    
    // Handle specific JWT errors
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid token format",
      })
    }
    
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token has expired",
      })
    }
    
    if (error.name === "NotBeforeError") {
      return res.status(401).json({
        success: false,
        message: "Token not active yet",
      })
    }

    // Generic error for other cases
    return res.status(401).json({
      success: false,
      message: "Token verification failed",
    })
  }
}

// Improved role-based middleware with better error handling
const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    // Check if user is authenticated (should be set by authMiddleware)
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      })
    }

    // Check if user has required role
    const userRole = req.user.role
    const rolesArray = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]
    
    if (!rolesArray.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role(s): ${rolesArray.join(", ")}. Your role: ${userRole}`,
      })
    }

    next()
  }
}

// Specific role middlewares using the generic requireRole function
const adminMiddleware = requireRole("admin")
const studentMiddleware = requireRole("student")
const teacherMiddleware = requireRole("teacher")

// Multi-role middleware examples
const adminOrTeacherMiddleware = requireRole(["admin", "teacher"])
const studentOrTeacherMiddleware = requireRole(["student", "teacher"])

// Optional: Middleware to check if user owns the resource
const requireOwnership = (resourceIdParam = "id") => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        })
      }

      const resourceId = req.params[resourceIdParam]
      const userId = req.user._id.toString()

      // Allow admins to access any resource
      if (req.user.role === "admin") {
        return next()
      }

      // Check if user owns the resource
      if (resourceId !== userId) {
        return res.status(403).json({
          success: false,
          message: "Access denied. You can only access your own resources.",
        })
      }

      next()
    } catch (error) {
      console.error("Ownership check error:", error)
      return res.status(500).json({
        success: false,
        message: "Error checking resource ownership",
      })
    }
  }
}

// Optional: Rate limiting middleware for sensitive operations
const rateLimitMiddleware = (maxAttempts = 5, windowMs = 15 * 60 * 1000) => {
  const attempts = new Map()
  
  return (req, res, next) => {
    const userId = req.user?._id?.toString() || req.ip
    const now = Date.now()
    
    if (!attempts.has(userId)) {
      attempts.set(userId, { count: 1, resetTime: now + windowMs })
      return next()
    }
    
    const userAttempts = attempts.get(userId)
    
    if (now > userAttempts.resetTime) {
      attempts.set(userId, { count: 1, resetTime: now + windowMs })
      return next()
    }
    
    if (userAttempts.count >= maxAttempts) {
      return res.status(429).json({
        success: false,
        message: "Too many requests. Please try again later.",
      })
    }
    
    userAttempts.count++
    next()
  }
}

module.exports = { 
  authMiddleware, 
  adminMiddleware, 
  studentMiddleware, 
  teacherMiddleware,
  adminOrTeacherMiddleware,
  studentOrTeacherMiddleware,
  requireRole,
  requireOwnership,
  rateLimitMiddleware
}