const express = require("express")
const {
  submitResult,
  getUserResults,
  getResultById,
  getAllResults,
  getQuizResults,
} = require("../controllers/ResultController")
const { authMiddleware, adminMiddleware, studentMiddleware } = require("../middleware/authMiddleware")

const router = express.Router()

// Student routes
router.post("/", authMiddleware, studentMiddleware, submitResult)
router.get("/my-results", authMiddleware, studentMiddleware, getUserResults)

// Shared routes
router.get("/:id", authMiddleware, getResultById)

// Admin routes
router.get("/", authMiddleware, adminMiddleware, getAllResults)
router.get("/quiz/:quizId", authMiddleware, adminMiddleware, getQuizResults)

module.exports = router
