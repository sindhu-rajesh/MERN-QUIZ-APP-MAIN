const Quiz = require("../models/Quiz")
const Result = require("../models/Result")

const createQuiz = async (req, res) => {
  try {
    const { title, description, duration, questions } = req.body

    const quiz = await Quiz.create({
      title,
      description,
      duration,
      questions,
      createdBy: req.user._id,
    })

    res.status(201).json({
      success: true,
      message: "Quiz created successfully",
      data: { quiz },
    })
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    })
  }
}

const getAllQuizzes = async (req, res) => {
  try {
    const quizzes = await Quiz.find({ isActive: true }).populate("createdBy", "name").select("-questions.correctAnswer")

    res.json({
      success: true,
      data: { quizzes },
    })
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    })
  }
}

const getQuizById = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id).populate("createdBy", "name")

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found",
      })
    }

    // If student, don't send correct answers
    if (req.user.role === "student") {
      const quizData = quiz.toObject()
      quizData.questions = quizData.questions.map((q) => ({
        _id: q._id,
        text: q.text,
        options: q.options,
      }))

      res.json({
        success: true,
        data: { quiz: quizData },
      })
    } else {
      res.json({
        success: true,
        data: { quiz },
      })
    }
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    })
  }
}

const updateQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found",
      })
    }

    res.json({
      success: true,
      message: "Quiz updated successfully",
      data: { quiz },
    })
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    })
  }
}

const deleteQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true })

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found",
      })
    }

    res.json({
      success: true,
      message: "Quiz deleted successfully",
    })
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    })
  }
}

const getAdminQuizzes = async (req, res) => {
  try {
    const quizzes = await Quiz.find({ createdBy: req.user._id }).populate("createdBy", "name").sort({ createdAt: -1 })

    res.json({
      success: true,
      data: { quizzes },
    })
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    })
  }
}

module.exports = {
  createQuiz,
  getAllQuizzes,
  getQuizById,
  updateQuiz,
  deleteQuiz,
  getAdminQuizzes,
}
