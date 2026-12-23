import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { config } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import topicRoutes from './routes/topicRoutes.js';
import questionRoutes from './routes/questionRoutes.js';
import subjectRoutes from './routes/subjectRoutes.js';
import executeRoutes from './routes/executeRoutes.js';
import submissionRoutes from './routes/submissionRoutes.js';
import mcqRoutes from './routes/mcqRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import bookmarkRoutes from './routes/bookmarkRoutes.js';
import mockInterviewRoutes from './routes/mockInterviewRoutes.js';
import roadmapRoutes from './routes/roadmapRoutes.js';
import companyRoutes from './routes/companyRoutes.js';
import experienceRoutes from './routes/experienceRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { mongoSanitize } from './middleware/sanitize.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { ApiError } from './utils/ApiError.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', config.trustProxy);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
        return callback(ApiError.forbidden(`CORS blocked for origin: ${origin}`, 'CORS_BLOCKED'));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(mongoSanitize());
  app.use(cookieParser());
  if (config.env !== 'production') app.use(morgan('dev'));

  const healthPayload = () => ({
    success: true,
    data: { status: 'ok', service: 'prepmate-server', env: config.env },
  });

  app.get('/health', (_req, res) => res.json(healthPayload()));
  app.use('/api/v1', apiLimiter);
  app.get('/api/v1/health', (_req, res) => res.json(healthPayload()));
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/activities', activityRoutes);
  app.use('/api/v1/topics', topicRoutes);
  app.use('/api/v1/questions', questionRoutes);
  app.use('/api/v1/subjects', subjectRoutes);
  app.use('/api/v1/execute', executeRoutes);
  app.use('/api/v1/submissions', submissionRoutes);
  app.use('/api/v1/mcqs', mcqRoutes);
  app.use('/api/v1/quizzes', quizRoutes);
  app.use('/api/v1/bookmarks', bookmarkRoutes);
  app.use('/api/v1/mock-interviews', mockInterviewRoutes);
  app.use('/api/v1/roadmaps', roadmapRoutes);
  app.use('/api/v1/companies', companyRoutes);
  app.use('/api/v1/experiences', experienceRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export default createApp;
