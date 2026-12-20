import mongoose from 'mongoose';
import { Activities, Questions, Submissions, UserProgress } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId } from '../utils/identifiers.js';
import { executeWithJudge0 } from '../utils/judge0.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const SUBMISSION_STATUSES = new Set([
  'pending',
  'accepted',
  'wrong-answer',
  'time-limit-exceeded',
  'runtime-error',
  'compile-error',
]);

async function resolveActiveQuestion({ questionId, questionSlug }) {
  let filter = null;
  if (questionId) {
    assertValidObjectId(questionId, 'question');
    filter = { _id: questionId, isActive: true };
  } else if (questionSlug) {
    filter = { slug: String(questionSlug).trim().toLowerCase(), isActive: true };
  } else {
    throw ApiError.badRequest('Either questionId or questionSlug is required', 'VALIDATION_ERROR');
  }

  // Only selected internally for test evaluation; never returned directly.
  const question = await Questions.findOne(filter).select('+testCases').lean();
  if (!question) throw ApiError.notFound('Question not found', 'QUESTION_NOT_FOUND');
  return question;
}

function getPublicTestCases(question) {
  const explicitPublic = (question.testCases || [])
    .filter((tc) => tc.isHidden === false)
    .map((tc) => ({ input: tc.input, expectedOutput: tc.expectedOutput, isHidden: false }));
  if (explicitPublic.length > 0) return explicitPublic;

  return (question.examples || []).map((ex) => ({
    input: ex.input,
    expectedOutput: ex.output,
    isHidden: false,
  }));
}

function getSubmissionTestCases(question) {
  if (Array.isArray(question.testCases) && question.testCases.length > 0) {
    return question.testCases.map((tc) => ({
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      isHidden: tc.isHidden !== false,
    }));
  }

  if (Array.isArray(question.examples) && question.examples.length > 0) {
    return question.examples.map((ex) => ({
      input: ex.input,
      expectedOutput: ex.output,
      isHidden: false,
    }));
  }

  throw ApiError.badRequest('This question has no test cases configured yet', 'NO_TEST_CASES');
}

function formatSubmission(doc, questionOverride = null) {
  const q = questionOverride || doc.question;
  return {
    id: doc._id.toString(),
    question: q
      ? typeof q === 'object' && q.title
        ? {
            id: q._id.toString(),
            title: q.title,
            slug: q.slug,
            difficulty: q.difficulty,
          }
        : q.toString()
      : null,
    language: doc.language,
    code: doc.code,
    status: doc.status,
    executionTime: doc.executionTime ?? null,
    memoryUsed: doc.memoryUsed ?? null,
    testCasesPassed: doc.testCasesPassed ?? 0,
    totalTestCases: doc.totalTestCases ?? 0,
    stdout: doc.stdout || '',
    stderr: doc.stderr || '',
    compileOutput: doc.compileOutput || '',
    submittedAt: doc.submittedAt || doc.createdAt,
  };
}

export async function runCode(
  { questionId, questionSlug, language, code, customInput },
  { executor = executeWithJudge0 } = {},
) {
  const question = await resolveActiveQuestion({ questionId, questionSlug });

  if (typeof customInput === 'string') {
    const res = await executor({ language, sourceCode: code, stdin: customInput });
    const passed = res.status !== 'compile-error' && res.status !== 'runtime-error' && res.status !== 'time-limit-exceeded';
    return {
      mode: 'run',
      isCustomInput: true,
      status: res.status,
      statusDescription: res.statusDescription,
      language,
      executionTime: res.executionTime,
      memoryUsed: res.memoryUsed,
      compileOutput: res.compileOutput,
      stderr: res.stderr,
      stdout: res.stdout,
      testCasesPassed: 0,
      totalTestCases: 0,
      results: [
        {
          index: 0,
          isHidden: false,
          input: customInput,
          stdout: res.stdout,
          stderr: res.stderr,
          compileOutput: res.compileOutput,
          status: res.status,
          passed,
          executionTime: res.executionTime,
          memoryUsed: res.memoryUsed,
        },
      ],
    };
  }

  const publicCases = getPublicTestCases(question);
  if (publicCases.length === 0) {
    throw ApiError.badRequest(
      'No sample test cases available for this question. Provide customInput to run.',
      'NO_PUBLIC_TEST_CASES',
    );
  }

  const results = [];
  let passedCount = 0;
  let overallStatus = 'accepted';
  let maxTime = null;
  let maxMemory = null;
  let compileOutput = '';
  let stderr = '';
  let lastStdout = '';

  for (let i = 0; i < publicCases.length; i += 1) {
    const tc = publicCases[i];
    const res = await executor({
      language,
      sourceCode: code,
      stdin: tc.input,
      expectedOutput: tc.expectedOutput,
    });

    const passed = res.status === 'accepted';
    if (passed) passedCount += 1;
    else if (overallStatus === 'accepted') overallStatus = res.status;

    if (res.executionTime !== null) maxTime = Math.max(maxTime ?? 0, res.executionTime);
    if (res.memoryUsed !== null) maxMemory = Math.max(maxMemory ?? 0, res.memoryUsed);
    if (res.compileOutput && !compileOutput) compileOutput = res.compileOutput;
    if (res.stderr && !stderr) stderr = res.stderr;
    if (res.stdout) lastStdout = res.stdout;

    results.push({
      index: i,
      isHidden: false,
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      stdout: res.stdout,
      stderr: res.stderr,
      compileOutput: res.compileOutput,
      status: res.status,
      passed,
      executionTime: res.executionTime,
      memoryUsed: res.memoryUsed,
    });

    if (res.status === 'compile-error') break;
  }

  return {
    mode: 'run',
    isCustomInput: false,
    status: overallStatus,
    language,
    executionTime: maxTime,
    memoryUsed: maxMemory,
    compileOutput,
    stderr,
    stdout: lastStdout,
    testCasesPassed: passedCount,
    totalTestCases: publicCases.length,
    results,
  };
}

export async function submitCode(
  { userId, questionId, questionSlug, language, code },
  { executor = executeWithJudge0 } = {},
) {
  const question = await resolveActiveQuestion({ questionId, questionSlug });
  const allCases = getSubmissionTestCases(question);

  const results = [];
  let passedCount = 0;
  let overallStatus = 'accepted';
  let maxTime = null;
  let maxMemory = null;
  let firstToken = null;
  let compileOutput = '';
  let stderr = '';
  let publicLastStdout = '';

  for (let i = 0; i < allCases.length; i += 1) {
    const tc = allCases[i];
    const res = await executor({
      language,
      sourceCode: code,
      stdin: tc.input,
      expectedOutput: tc.expectedOutput,
    });

    if (!firstToken && res.token) firstToken = res.token;
    const passed = res.status === 'accepted';
    if (passed) passedCount += 1;
    else if (overallStatus === 'accepted') overallStatus = res.status;

    if (res.executionTime !== null) maxTime = Math.max(maxTime ?? 0, res.executionTime);
    if (res.memoryUsed !== null) maxMemory = Math.max(maxMemory ?? 0, res.memoryUsed);
    if (res.compileOutput && !compileOutput) compileOutput = res.compileOutput;
    if (res.stderr && !stderr) stderr = res.stderr;

    // Never expose hidden test-case inputs, expected outputs, or raw hidden stdout.
    if (tc.isHidden) {
      results.push({
        index: i,
        isHidden: true,
        status: res.status,
        passed,
        executionTime: res.executionTime,
        memoryUsed: res.memoryUsed,
      });
    } else {
      if (res.stdout) publicLastStdout = res.stdout;
      results.push({
        index: i,
        isHidden: false,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        stdout: res.stdout,
        stderr: res.stderr,
        compileOutput: res.compileOutput,
        status: res.status,
        passed,
        executionTime: res.executionTime,
        memoryUsed: res.memoryUsed,
      });
    }

    if (res.status === 'compile-error') break;
  }

  const submission = await Submissions.create({
    user: userId,
    question: question._id,
    language,
    code,
    status: overallStatus,
    executionTime: maxTime ?? undefined,
    memoryUsed: maxMemory ?? undefined,
    judge0Token: firstToken ?? undefined,
    testCasesPassed: passedCount,
    totalTestCases: allCases.length,
    stdout: publicLastStdout.slice(0, 10000),
    stderr: stderr.slice(0, 10000),
    compileOutput: compileOutput.slice(0, 10000),
    submittedAt: new Date(),
  });

  // Update UserProgress and Activity log cleanly.
  const existingProgress = await UserProgress.findOne({ user: userId, question: question._id });
  if (!existingProgress) {
    await UserProgress.create({
      user: userId,
      question: question._id,
      status: overallStatus === 'accepted' ? 'solved' : 'attempted',
      solvedAt: overallStatus === 'accepted' ? new Date() : undefined,
      attempts: 1,
      bestSubmission: overallStatus === 'accepted' ? submission._id : undefined,
    });
  } else {
    existingProgress.attempts = (existingProgress.attempts || 0) + 1;
    if (overallStatus === 'accepted') {
      existingProgress.status = 'solved';
      if (!existingProgress.solvedAt) existingProgress.solvedAt = new Date();
      if (!existingProgress.bestSubmission) existingProgress.bestSubmission = submission._id;
    } else if (existingProgress.status !== 'solved') {
      existingProgress.status = 'attempted';
    }
    await existingProgress.save();
  }

  if (overallStatus === 'accepted') {
    await Activities.create({
      user: userId,
      type: 'solved',
      referenceId: question._id,
      metadata: {
        title: question.title,
        slug: question.slug,
        language,
      },
    });
  }

  const [totalSubs, acceptedSubs] = await Promise.all([
    Submissions.countDocuments({ question: question._id }),
    Submissions.countDocuments({ question: question._id, status: 'accepted' }),
  ]);
  if (totalSubs > 0) {
    await Questions.updateOne(
      { _id: question._id },
      { $set: { acceptedRate: Math.round((acceptedSubs / totalSubs) * 100) } },
    );
  }

  return {
    mode: 'submit',
    submission: formatSubmission(submission, question),
    status: overallStatus,
    language,
    executionTime: maxTime,
    memoryUsed: maxMemory,
    compileOutput,
    stderr,
    testCasesPassed: passedCount,
    totalTestCases: allCases.length,
    results,
  };
}

export async function listUserSubmissions(userId, query = {}) {
  const { page, limit, skip, sort } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['submittedAt', 'createdAt', 'status'],
    defaultSort: '-submittedAt',
  });

  const filter = { user: new mongoose.Types.ObjectId(userId) };

  if (typeof query.questionId === 'string' && query.questionId.trim()) {
    assertValidObjectId(query.questionId.trim(), 'question');
    filter.question = query.questionId.trim();
  } else if (typeof query.questionSlug === 'string' && query.questionSlug.trim()) {
    const q = await Questions.findOne({ slug: query.questionSlug.trim().toLowerCase() }).select('_id').lean();
    if (!q) {
      return {
        items: [],
        pagination: buildPaginationMeta({ page, limit, total: 0 }),
      };
    }
    filter.question = q._id;
  }

  if (typeof query.status === 'string' && query.status.trim()) {
    const status = query.status.trim().toLowerCase();
    if (!SUBMISSION_STATUSES.has(status)) {
      throw ApiError.badRequest('Invalid submission status filter', 'VALIDATION_ERROR');
    }
    filter.status = status;
  }

  const [docs, total] = await Promise.all([
    Submissions.find(filter)
      .populate('question', 'title slug difficulty')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Submissions.countDocuments(filter),
  ]);

  return {
    items: docs.map((doc) => formatSubmission(doc)),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getSubmissionById(userId, userRole, submissionId) {
  assertValidObjectId(submissionId, 'submission');
  const submission = await Submissions.findById(submissionId)
    .populate('question', 'title slug difficulty')
    .lean();
  if (!submission) throw ApiError.notFound('Submission not found', 'SUBMISSION_NOT_FOUND');

  if (submission.user.toString() !== userId.toString() && userRole !== 'admin') {
    throw ApiError.forbidden('You do not have permission to view this submission');
  }

  return formatSubmission(submission);
}
