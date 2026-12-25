import Handover from '../models/Handover.js';
import Incident from '../models/Incident.js';
import Task from '../models/Task.js';
import { gateSummary } from '../services/gateService.js';
import { LEVELS } from '../utils/constants.js';
import { dayFormatter, dayKeys, startOfDay } from '../utils/time.js';

const RANGES = [7, 30, 90];
const unresolved = { status: { $ne: 'Resolved' } };
const unfinished = { status: { $ne: 'Completed' } };

function safeTimeZone(value) {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: value || 'UTC' }).resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}

/** Count documents per value of a field, returning zero for missing values. */
async function countByLevel(Model, field, match) {
  const rows = await Model.aggregate([{ $match: match }, { $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
  const counts = Object.fromEntries(rows.map((row) => [row._id, row.count]));
  return LEVELS.map((name) => ({ name, count: counts[name] || 0 }));
}

async function countByDay(dateField, match, timezone) {
  const rows = await Incident.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: `$${dateField}`, timezone } },
        all: { $sum: 1 },
        urgent: { $sum: { $cond: [{ $in: ['$severity', ['Critical', 'High']] }, 1, 0] } },
        critical: { $sum: { $cond: [{ $eq: ['$severity', 'Critical'] }, 1, 0] } },
      },
    },
  ]);
  return new Map(rows.map((row) => [row._id, row]));
}

async function incidentTrend(scope, keys, since, timezone) {
  const [created, resolved] = await Promise.all([
    countByDay('createdAt', scope({ createdAt: { $gte: since } }), timezone),
    countByDay('resolvedAt', scope({ resolvedAt: { $gte: since } }), timezone),
  ]);
  return keys.map((date) => ({
    date,
    created: created.get(date)?.all || 0,
    resolved: resolved.get(date)?.all || 0,
    urgentCreated: created.get(date)?.urgent || 0,
    urgentResolved: resolved.get(date)?.urgent || 0,
    criticalCreated: created.get(date)?.critical || 0,
    criticalResolved: resolved.get(date)?.critical || 0,
  }));
}

/** The services with most unresolved incidents, with new incidents for each of the last 7 days. */
async function affectedServices(scope, timezone) {
  const rows = await Incident.aggregate([
    { $match: scope(unresolved) },
    { $group: { _id: '$serviceName', open: { $sum: 1 } } },
    { $sort: { open: -1, _id: 1 } },
  ]);
  const top = rows.slice(0, 3);
  const keys = dayKeys(7, timezone);
  const recent = await Incident.find(scope({ serviceName: { $in: top.map((r) => r._id) }, createdAt: { $gte: startOfDay(keys[0], timezone) } }))
    .select('serviceName createdAt')
    .lean();
  const dayOf = dayFormatter(timezone);
  return {
    total: rows.length,
    top: top.map(({ _id, open }) => ({
      name: _id,
      open,
      week: keys.map((date) => recent.filter((i) => i.serviceName === _id && dayOf(i.createdAt) === date).length),
    })),
  };
}

/**
 * Unresolved incidents at the end of each day, split by severity. Worked out from
 * createdAt and resolvedAt, so a reopened incident counts as open all along.
 */
async function openBacklog(scope, keys, since, timezone) {
  const items = await Incident.find(scope({ $or: [{ resolvedAt: null }, { resolvedAt: { $gte: since } }] }))
    .select('severity createdAt resolvedAt')
    .lean();
  const dayOf = dayFormatter(timezone);
  const rows = items.map((i) => ({
    band: i.severity === 'Critical' ? 'critical' : i.severity === 'High' ? 'high' : 'other',
    from: dayOf(i.createdAt),
    until: i.resolvedAt ? dayOf(i.resolvedAt) : null,
  }));
  return keys.map((date) => {
    const point = { date, critical: 0, high: 0, other: 0 };
    for (const row of rows) {
      if (row.from <= date && (!row.until || row.until > date)) point[row.band] += 1;
    }
    return point;
  });
}

export async function stats(req, res) {
  const days = RANGES.includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const timezone = safeTimeZone(req.query.tz);
  // The range is whole calendar days in the viewer's time zone, today included.
  const keys = dayKeys(days, timezone);
  const since = startOfDay(keys[0], timezone);
  const { scope } = req.ws;
  const inRange = scope({ createdAt: { $gte: since } });
  const visible = scope({ $or: [{ status: 'submitted' }, { createdBy: req.user._id }] });

  const [
    total, open, critical, resolved, severity, trend, backlog,
    openNow, pendingTasks, overdueTasks, unacknowledged,
    taskPriority, taskList, recentHandovers, recentIncidents,
    totalTasks, submittedHandovers, services,
  ] = await Promise.all([
    Incident.countDocuments(inRange),
    Incident.countDocuments({ ...inRange, ...unresolved }),
    Incident.countDocuments({ ...inRange, severity: 'Critical' }),
    Incident.countDocuments({ ...inRange, status: 'Resolved' }),
    countByLevel(Incident, 'severity', inRange),
    incidentTrend(scope, keys, since, timezone),
    openBacklog(scope, keys, since, timezone),
    Incident.countDocuments(scope(unresolved)),
    Task.countDocuments(scope(unfinished)),
    Task.countDocuments(scope({ ...unfinished, dueDate: { $lt: new Date() } })),
    Handover.countDocuments(scope({ status: 'submitted', acknowledgementStatus: { $ne: 'Acknowledged' } })),
    countByLevel(Task, 'priority', scope(unfinished)),
    Task.find(scope(unfinished)).sort({ dueDate: 1 }).limit(5).populate('assignedTo', 'name'),
    Handover.find(visible).sort({ updatedAt: -1 }).limit(5).populate('createdBy incomingEngineer', 'name'),
    Incident.find(scope(unresolved)).sort({ createdAt: -1 }).limit(5),
    Task.countDocuments(scope()),
    Handover.countDocuments(scope({ status: 'submitted' })),
    affectedServices(scope, timezone),
  ]);

  const gate = await gateSummary(req);

  res.json({
    success: true,
    data: {
      gate,
      range: { days },
      overview: { total, open, critical, resolved },
      kpis: { openIncidents: openNow, pendingTasks, overdueTasks, unacknowledged },
      totals: { tasks: totalTasks, submittedHandovers },
      severity, trend, backlog, services, taskPriority, taskList, recentHandovers, recentIncidents,
    },
  });
}
