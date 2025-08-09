const Result = require("../models/Result");
const Quiz = require("../models/Quiz");
const mongoose = require("mongoose");

const submitResult = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { quizId, answers } = req.body;

    // Validate request body
    if (!quizId || !answers) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Quiz ID and answers are required",
        errorCode: "MISSING_REQUIRED_FIELDS"
      });
    }

    if (!Array.isArray(answers)) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Answers must be an array",
        errorCode: "INVALID_ANSWERS_FORMAT"
      });
    }

    // Check if user already attempted this quiz (within transaction)
    const existingResult = await Result.findOne({
      user: req.user._id,
      quiz: quizId,
    })
      .select("_id")
      .session(session);

    if (existingResult) {
      await session.abortTransaction();
      return res.status(409).json({
        success: false,
        message: "You have already attempted this quiz",
        existingResultId: existingResult._id,
        errorCode: "DUPLICATE_ATTEMPT"
      });
    }

    // Get quiz with questions (within transaction)
    const quiz = await Quiz.findById(quizId)
      .select("questions title description")
      .session(session);

    if (!quiz) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Quiz not found",
        errorCode: "QUIZ_NOT_FOUND"
      });
    }

    // Validate answers length matches quiz questions
    if (answers.length !== quiz.questions.length) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Number of answers doesn't match quiz questions",
        errorCode: "ANSWER_LENGTH_MISMATCH"
      });
    }

    // Calculate score and process answers
    let score = 0;
    const processedAnswers = quiz.questions.map((question, index) => {
      const answer = answers[index] || {};
      const selectedAnswer = 
        answer.selectedAnswer !== undefined && 
        Number.isInteger(answer.selectedAnswer) && 
        answer.selectedAnswer >= 0
          ? answer.selectedAnswer 
          : -1;
      
      const isCorrect = selectedAnswer === question.correctAnswer;
      
      if (isCorrect) score++;

      return {
        questionId: question._id,
        questionText: question.text,
        options: question.options,
        selectedAnswer,
        correctAnswer: question.correctAnswer,
        isCorrect,
      };
    });

    // Create new result (within transaction)
    const resultData = {
      user: req.user._id,
      quiz: quizId,
      score,
      totalQuestions: quiz.questions.length,
      answers: processedAnswers,
      completedAt: new Date()
    };

    const [result] = await Result.create([resultData], { session });

    // Populate result with minimal required data
    const populatedResult = {
      ...result.toObject(),
      quiz: {
        _id: quiz._id,
        title: quiz.title,
        description: quiz.description
      },
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email
      }
    };

    await session.commitTransaction();

    res.status(201).json({
      success: true,
      message: "Quiz submitted successfully",
      data: { result: populatedResult },
    });
  } catch (error) {
    await session.abortTransaction();
    console.error("Error submitting quiz result:", error);
    
    const errorResponse = {
      success: false,
      message: "Internal server error",
    };

    if (process.env.NODE_ENV === 'development') {
      errorResponse.error = error.message;
      errorResponse.stack = error.stack;
    }

    res.status(500).json(errorResponse);
  } finally {
    session.endSession();
  }
};

const getUserResults = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const [results, total] = await Promise.all([
      Result.find({ user: req.user._id })
        .populate("quiz", "title description")
        .sort({ completedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Result.countDocuments({ user: req.user._id })
    ]);

    res.json({
      success: true,
      data: { 
        results,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          pages: Math.ceil(total / limit)
        }
      },
    });
  } catch (error) {
    console.error("Error fetching user results:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch user results",
      errorCode: "FETCH_RESULTS_FAILED",
      ...(process.env.NODE_ENV === 'development' && { error: error.message })
    });
  }
};

const getResultById = async (req, res) => {
  try {
    const result = await Result.findById(req.params.id)
      .populate("quiz")
      .populate("user", "name email")
      .lean();

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Result not found",
        errorCode: "RESULT_NOT_FOUND"
      });
    }

    // Check if user owns this result or is admin
    if (result.user._id.toString() !== req.user._id.toString() && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied",
        errorCode: "ACCESS_DENIED"
      });
    }

    res.json({
      success: true,
      data: { result },
    });
  } catch (error) {
    console.error("Error fetching result by ID:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch result",
      errorCode: "FETCH_RESULT_FAILED",
      ...(process.env.NODE_ENV === 'development' && { error: error.message })
    });
  }
};

const getAllResults = async (req, res) => {
  try {
    // Only allow admins to access all results
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied",
        errorCode: "ADMIN_ACCESS_REQUIRED"
      });
    }

    const { page = 1, limit = 20, search = "" } = req.query;
    const skip = (page - 1) * limit;

    const query = {};
    if (search) {
      query.$or = [
        { 'user.name': { $regex: search, $options: 'i' } },
        { 'quiz.title': { $regex: search, $options: 'i' } }
      ];
    }

    const [results, total] = await Promise.all([
      Result.find(query)
        .populate("quiz", "title")
        .populate("user", "name email")
        .sort({ completedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Result.countDocuments(query)
    ]);

    res.json({
      success: true,
      data: { 
        results,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          pages: Math.ceil(total / limit)
        }
      },
    });
  } catch (error) {
    console.error("Error fetching all results:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch results",
      errorCode: "FETCH_ALL_RESULTS_FAILED",
      ...(process.env.NODE_ENV === 'development' && { error: error.message })
    });
  }
};

const getQuizResults = async (req, res) => {
  try {
    const { quizId } = req.params;
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    // Check if user is admin or instructor who owns the quiz
    if (req.user.role !== "admin") {
      const quiz = await Quiz.findById(quizId).select("createdBy");
      if (!quiz || quiz.createdBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: "Access denied",
          errorCode: "QUIZ_OWNER_ACCESS_REQUIRED"
        });
      }
    }

    const [results, total] = await Promise.all([
      Result.find({ quiz: quizId })
        .populate("user", "name email")
        .sort({ score: -1, completedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Result.countDocuments({ quiz: quizId })
    ]);

    res.json({
      success: true,
      data: { 
        results,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          pages: Math.ceil(total / limit)
        }
      },
    });
  } catch (error) {
    console.error("Error fetching quiz results:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch quiz results",
      errorCode: "FETCH_QUIZ_RESULTS_FAILED",
      ...(process.env.NODE_ENV === 'development' && { error: error.message })
    });
  }
};

module.exports = {
  submitResult,
  getUserResults,
  getResultById,
  getAllResults,
  getQuizResults,
};