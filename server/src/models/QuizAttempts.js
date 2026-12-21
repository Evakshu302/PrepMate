import mongoose from 'mongoose';

const questionResultSchema = new mongoose.Schema(
  {
    mcqId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MCQs',
      required: [true, 'mcqId is required'],
    },
    selectedOptionIndex: {
      type: Number,
      required: [true, 'selectedOptionIndex is required'],
      min: [0, 'selectedOptionIndex must be a non-negative integer'],
      max: [3, 'selectedOptionIndex must be between 0 and 3'],
    },
    correctOptionIndex: {
      type: Number,
      required: [true, 'correctOptionIndex is required'],
    },
    isCorrect: {
      type: Boolean,
      required: [true, 'isCorrect is required'],
    },
    explanation: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

const quizAttemptSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subjects',
    },
    questions: {
      type: [questionResultSchema],
      required: [true, 'Questions are required'],
    },
    score: {
      type: Number,
      required: [true, 'Score is required'],
      min: [0, 'Score cannot be negative'],
    },
    totalQuestions: {
      type: Number,
      required: [true, 'Total questions is required'],
      min: [1, 'Total questions must be at least 1'],
    },
    timeSpentSeconds: {
      type: Number,
      min: [0, 'Time spent cannot be negative'],
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

quizAttemptSchema.index({ user: 1, completedAt: -1 });
quizAttemptSchema.index({ 'questions.mcqId': 1 });
quizAttemptSchema.index({ subject: 1, completedAt: -1 });

export const QuizAttempts = mongoose.models.QuizAttempts || mongoose.model('QuizAttempts', quizAttemptSchema);
export default QuizAttempts;
