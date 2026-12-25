import { Router } from 'express';
import * as invitations from '../controllers/invitationController.js';
import * as joins from '../controllers/joinRequestController.js';
import * as org from '../controllers/organizationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { inviteLimiter } from '../middleware/rateLimit.js';
import { validateBody, validateId } from '../middleware/validationMiddleware.js';
import { requirePermission, workspace } from '../middleware/workspace.js';
import {
  companySchema, companySettingsSchema, departmentSchema, invitationSchema, joinCodeSchema,
  joinRequestSchema, memberSchema, reviewSchema, tokenSchema,
} from '../validators/schemas.js';
import { partial } from '../validators/validate.js';

const router = Router();
router.param('id', validateId);
const member = [protect, workspace];
const may = (permission, message) => [...member, requirePermission(permission, message)];

// Before someone belongs to a company.
router.post('/companies', protect, validateBody(companySchema), org.createWorkspace);
router.post('/invitations/preview', inviteLimiter, validateBody(tokenSchema), invitations.preview);
router.post('/invitations/accept', inviteLimiter, protect, validateBody(tokenSchema), invitations.accept);
router.post('/join-requests/lookup', inviteLimiter, protect, validateBody(joinCodeSchema), joins.lookup);
router.post('/join-requests', inviteLimiter, protect, validateBody(joinRequestSchema), joins.create);
router.get('/join-requests/mine', protect, joins.mine);
router.patch('/join-requests/:id/cancel', protect, joins.cancel);

// Inside a company.
router.get('/workspace', member, org.current);
router.patch('/workspace', may('company:manage'), validateBody(companySettingsSchema), org.updateCompany);
router.post('/workspace/join-code', may('company:manage'), org.rotateJoinCode);
router.get('/readiness', member, org.readinessOverview);
router.get('/users', member, org.listMembers);
router.patch('/members/:id', may('members:manage'), validateBody(memberSchema), org.updateMember);
router.get('/departments', member, org.listDepartments);
router.post('/departments', may('departments:manage', 'You do not have permission to manage this department'), validateBody(departmentSchema), org.createDepartment);
router.patch('/departments/:id', may('departments:manage', 'You do not have permission to manage this department'), validateBody(partial(departmentSchema)), org.updateDepartment);
router.get('/invitations', may('invitations:manage'), invitations.list);
router.post('/invitations', may('invitations:manage'), validateBody(invitationSchema), invitations.create);
router.patch('/invitations/:id/revoke', may('invitations:manage'), invitations.revoke);
router.get('/join-requests', may('joinRequests:review'), joins.list);
router.patch('/join-requests/:id', may('joinRequests:review'), validateBody(reviewSchema), joins.review);
export default router;
