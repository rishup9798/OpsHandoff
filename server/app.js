import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { stats } from './controllers/dashboardController.js';
import { protect } from './middleware/authMiddleware.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import { readOnlyForViewers, workspace } from './middleware/workspace.js';
import activityRoutes from './routes/activityRoutes.js';
import authRoutes from './routes/authRoutes.js';
import handoverRoutes from './routes/handoverRoutes.js';
import incidentRoutes from './routes/incidentRoutes.js';
import organizationRoutes from './routes/organizationRoutes.js';
import taskRoutes from './routes/taskRoutes.js';

const app = express();
app.use(helmet()); // security headers, also removes X-Powered-By
app.use(cors({ origin: env.clientUrl.split(',') }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
app.use('/api/auth', authRoutes);
app.use('/api', organizationRoutes);

// Company records: logged in, inside a workspace, and read-only for viewers.
const records = [protect, workspace, readOnlyForViewers];
app.get('/api/dashboard/stats', records, stats);
app.use('/api/handovers', records, handoverRoutes);
app.use('/api/incidents', records, incidentRoutes);
app.use('/api/tasks', records, taskRoutes);
app.use('/api/activities', records, activityRoutes);

app.use(notFound);
app.use(errorHandler);
export default app;
