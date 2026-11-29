import { Router } from 'express';
import { randomUUID } from 'crypto';
import { isDatabaseConfigured } from './db.js';
import { recordStore } from './record-store.js';

const router = Router();

interface Notification {
  id: string;
  type: string;
  priority: string;
  title: string;
  message: string;
  projectId?: string;
  projectName?: string;
  timestamp: string;
  read: boolean;
  userId: string;
}

const notifications = recordStore<Notification>('notifications');

// Sample notifications for local development. Never loaded into a real database.
async function seedSampleData() {
  const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000).toISOString();
  const samples: Notification[] = [
    {
      id: 'notif-1',
      type: 'risk',
      priority: 'high',
      title: 'High Risk Identified',
      message: 'Concrete delivery delay risk has high probability and impact',
      projectId: 'proj-pm-4',
      projectName: 'Anna Regina Sports Complex',
      timestamp: minutesAgo(5),
      read: false,
      userId: 'user-6'
    },
    {
      id: 'notif-2',
      type: 'deadline',
      priority: 'medium',
      title: 'Action Due Soon',
      message: 'Risk mitigation plan for weather delays due in 2 days',
      projectId: 'proj-pm-1',
      projectName: 'Essequibo Coast School Renovation',
      timestamp: minutesAgo(15),
      read: false,
      userId: 'user-6'
    },
    {
      id: 'notif-3',
      type: 'issue',
      priority: 'critical',
      title: 'Critical Issue Escalated',
      message: 'Foundation inspection failed - immediate action required',
      projectId: 'proj-pm-4',
      projectName: 'Anna Regina Sports Complex',
      timestamp: minutesAgo(30),
      read: false,
      userId: 'user-6'
    },
    {
      id: 'notif-4',
      type: 'success',
      priority: 'low',
      title: 'Risk Mitigated',
      message: 'Weather contingency plan successfully implemented',
      projectId: 'proj-pm-1',
      projectName: 'Essequibo Coast School Renovation',
      timestamp: minutesAgo(2 * 60),
      read: true,
      userId: 'user-6'
    },
    {
      id: 'notif-5',
      type: 'status',
      priority: 'medium',
      title: 'Project Status Updated',
      message: 'Anna Regina Sports Complex moved to planning phase',
      projectId: 'proj-pm-4',
      projectName: 'Anna Regina Sports Complex',
      timestamp: minutesAgo(4 * 60),
      read: true,
      userId: 'user-6'
    }
  ];
  for (const sample of samples) await notifications.set(sample.id, sample);
}

if (!isDatabaseConfigured) {
  void seedSampleData();
}

// Authentication middleware (matching the main routes.ts pattern)
const requireAuth = (req: any, res: any, next: any) => {
  if (!req.session?.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.user = req.session.user;
  next();
};

// A user's own notifications, newest first
async function notificationsFor(userId: string) {
  return (await notifications.values())
    .filter(n => n.userId === userId)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

const unreadCount = (list: Notification[]) => list.filter(n => !n.read).length;

// GET /api/notifications - Get all notifications for a user
router.get('/api/notifications', requireAuth, async (req: any, res: any) => {
  try {
    const userNotifications = await notificationsFor(req.user.id);
    res.json({
      notifications: userNotifications,
      unreadCount: unreadCount(userNotifications)
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

// PUT /api/notifications/read-all - Mark all notifications as read
router.put('/api/notifications/read-all', requireAuth, async (req: any, res: any) => {
  try {
    for (const notification of await notificationsFor(req.user.id)) {
      if (!notification.read) {
        await notifications.set(notification.id, { ...notification, read: true });
      }
    }
    res.json({ success: true, unreadCount: 0 });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({ error: 'Failed to mark all notifications as read' });
  }
});

// PUT /api/notifications/:id/read - Mark notification as read
router.put('/api/notifications/:id/read', requireAuth, async (req: any, res: any) => {
  try {
    const existing = await notifications.get(req.params.id);
    // Someone else's notification is treated as not found
    if (!existing || existing.userId !== req.user.id) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    const notification = { ...existing, read: true };
    await notifications.set(notification.id, notification);

    res.json({
      success: true,
      notification,
      unreadCount: unreadCount(await notificationsFor(req.user.id))
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ error: 'Failed to mark notification as read' });
  }
});

// DELETE /api/notifications/:id - Dismiss notification
router.delete('/api/notifications/:id', requireAuth, async (req: any, res: any) => {
  try {
    const existing = await notifications.get(req.params.id);
    if (!existing || existing.userId !== req.user.id) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    await notifications.delete(existing.id);

    res.json({
      success: true,
      unreadCount: unreadCount(await notificationsFor(req.user.id))
    });
  } catch (error) {
    console.error('Error dismissing notification:', error);
    res.status(500).json({ error: 'Failed to dismiss notification' });
  }
});

// POST /api/notifications - Create a new notification (for testing)
router.post('/api/notifications', requireAuth, async (req: any, res: any) => {
  try {
    const { type, priority, title, message, projectId, projectName } = req.body;

    const newNotification: Notification = {
      id: `notif-${randomUUID()}`,
      type,
      priority,
      title,
      message,
      projectId,
      projectName,
      timestamp: new Date().toISOString(),
      read: false,
      userId: req.user.id
    };

    await notifications.set(newNotification.id, newNotification);

    res.status(201).json({
      success: true,
      notification: newNotification
    });
  } catch (error) {
    console.error('Error creating notification:', error);
    res.status(500).json({ error: 'Failed to create notification' });
  }
});

export default router;
