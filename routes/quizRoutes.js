const express = require("express")
const {
  createQuiz,
  getAllQuizzes,
  getQuizById,
  updateQuiz,
  deleteQuiz,
  getAdminQuizzes,
} = require("../controllers/QuizController")
const { authMiddleware, adminMiddleware } = require("../middleware/authMiddleware")

const router = express.Router()

// Public routes (protected by auth)
router.get("/", authMiddleware, getAllQuizzes)
router.get("/:id", authMiddleware, getQuizById)

// Admin only routes
router.post("/", authMiddleware, adminMiddleware, createQuiz)
router.put("/:id", authMiddleware, adminMiddleware, updateQuiz)
router.delete("/:id", authMiddleware, adminMiddleware, deleteQuiz)
router.get("/admin/my-quizzes", authMiddleware, adminMiddleware, getAdminQuizzes)

module.exports = router
