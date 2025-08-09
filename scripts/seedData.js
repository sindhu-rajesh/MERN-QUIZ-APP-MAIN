const mongoose = require("mongoose")
const User = require("../models/User")
const Quiz = require("../models/Quiz")
require("dotenv").config()

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/quiz-app")

    // Clear existing data
    await User.deleteMany({})
    await Quiz.deleteMany({})

    // Create admin user
    const admin = await User.create({
      name: "Admin User",
      email: "admin@quiz.com",
      password: "admin123",
      role: "admin",
    })

    // Create student user
    const student = await User.create({
      name: "John Student",
      email: "student@quiz.com",
      password: "student123",
      role: "student",
    })

    // Create sample quiz
    const quiz = await Quiz.create({
      title: "JavaScript Basics",
      description: "Test your knowledge of JavaScript fundamentals",
      duration: 30,
      createdBy: admin._id,
      questions: [
        {
          text: "What is the correct way to declare a variable in JavaScript?",
          options: ["var x = 5;", "variable x = 5;", "v x = 5;", "declare x = 5;"],
          correctAnswer: 0,
        },
        {
          text: "Which method is used to add an element to the end of an array?",
          options: ["append()", "push()", "add()", "insert()"],
          correctAnswer: 1,
        },
        {
          text: 'What does "DOM" stand for?',
          options: [
            "Document Object Model",
            "Data Object Management",
            "Dynamic Object Method",
            "Document Oriented Model",
          ],
          correctAnswer: 0,
        },
        {
          text: "Which operator is used for strict equality in JavaScript?",
          options: ["==", "===", "=", "!="],
          correctAnswer: 1,
        },
        {
          text: "What is the result of typeof null in JavaScript?",
          options: ["null", "undefined", "object", "boolean"],
          correctAnswer: 2,
        },
      ],
    })

    console.log("Sample data created successfully!")
    console.log("Admin: admin@quiz.com / admin123")
    console.log("Student: student@quiz.com / student123")

    process.exit(0)
  } catch (error) {
    console.error("Error seeding data:", error)
    process.exit(1)
  }
}

seedData()
