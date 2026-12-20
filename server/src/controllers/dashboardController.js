import * as dashboardService from '../services/dashboardService.js';

export async function getDashboard(req, res, next) {
  try {
    const data = await dashboardService.getUserDashboard(req.user);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getActivities(req, res, next) {
  try {
    const data = await dashboardService.getUserActivities(req.user._id, req.query);
    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}
