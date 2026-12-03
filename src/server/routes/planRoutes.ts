import { Router, Response } from 'express';
import { AuthRequest, requireAuth, requireAdmin } from '../middleware/auth';
import { PlanService, QuotaExceededError } from '../services/planService';

const router = Router();

// Get current user's active subscription plan, daily usage quotas & notification count
router.get('/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const status = await PlanService.getUserPlanAndUsage(userId);
    res.json({ success: true, data: status });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Consume 1 daily Live Camera credit before opening webcam
router.post('/consume-live', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const status = await PlanService.checkAndConsumeQuota(userId, 'live');
    res.json({ success: true, data: status });
  } catch (err: any) {
    if (err instanceof QuotaExceededError) {
      return res.status(429).json({
        success: false,
        quotaExceeded: true,
        quotaType: err.quotaType,
        planCode: err.planCode,
        limit: err.limit,
        used: err.used,
        error: err.message,
      });
    }
    res.status(400).json({ success: false, error: err.message });
  }
});

// Submit a bKash payment transaction (TxID, phone number, amount, payment screenshot)
router.post('/bkash-submit', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const tx = await PlanService.submitBkashTransaction(userId, {
      planCode: req.body?.planCode,
      transactionId: req.body?.transactionId,
      senderPhone: req.body?.senderPhone,
      amount: req.body?.amount,
      screenshotData: req.body?.screenshotData,
    });
    res.status(201).json({
      success: true,
      message: 'bKash transaction submitted successfully for admin review.',
      data: tx,
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Get logged-in user's bKash transaction history & message threads
router.get('/my-transactions', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const txs = await PlanService.getUserTransactions(userId);
    res.json({ success: true, data: txs });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Get logged-in user's notifications
router.get('/notifications', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const items = await PlanService.getUserNotifications(userId);
    res.json({ success: true, data: items });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Mark notification(s) as read
router.post('/notifications/read', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const notificationId = req.body?.notificationId ? Number(req.body.notificationId) : undefined;
    await PlanService.markNotificationsRead(userId, notificationId);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Get dispute messages for a transaction (owner or admin)
router.get('/transactions/:id/messages', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const txRowId = Number(req.params.id);
    if (!Number.isFinite(txRowId)) {
      return res.status(400).json({ success: false, error: 'Invalid transaction ID.' });
    }
    const requesterId = req.user!.userId;
    const requesterRole = req.user!.role === 'admin' ? 'admin' : 'user';
    const messages = await PlanService.getTransactionMessages(txRowId, requesterId, requesterRole);
    res.json({ success: true, data: messages });
  } catch (err: any) {
    const status = err.message.startsWith('Access denied') ? 403 : 400;
    res.status(status).json({ success: false, error: err.message });
  }
});

// Send dispute message or admin reply on a transaction
router.post('/transactions/:id/messages', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const txRowId = Number(req.params.id);
    if (!Number.isFinite(txRowId)) {
      return res.status(400).json({ success: false, error: 'Invalid transaction ID.' });
    }
    const senderId = req.user!.userId;
    const senderRole = req.user!.role === 'admin' ? 'admin' : 'user';
    const msg = await PlanService.addTransactionMessage(txRowId, senderId, senderRole, req.body?.message);
    res.status(201).json({ success: true, data: msg });
  } catch (err: any) {
    const status = err.message.startsWith('Access denied') ? 403 : 400;
    res.status(status).json({ success: false, error: err.message });
  }
});

// ADMIN: List all bKash transactions
router.get('/admin/transactions', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : undefined;
    const txs = await PlanService.getAdminTransactions(statusFilter);
    res.json({ success: true, data: txs });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// ADMIN: Accept, Deny, or mark Waiting a bKash transaction
router.post('/admin/transactions/:id/decision', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const txRowId = Number(req.params.id);
    if (!Number.isFinite(txRowId)) {
      return res.status(400).json({ success: false, error: 'Invalid transaction ID.' });
    }
    const adminId = req.user!.userId;
    const decision = req.body?.decision;
    const adminNote = req.body?.adminNote;
    const updated = await PlanService.moderateTransaction(adminId, txRowId, decision, adminNote);
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

export default router;
