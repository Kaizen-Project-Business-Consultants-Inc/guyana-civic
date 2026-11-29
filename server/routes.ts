import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage.js";
import { isDatabaseConfigured } from "./db.js";
import {
  insertTimesheetSchema,
  insertTimesheetEntrySchema,
  insertLeaveRequestSchema,
  directoryFiltersSchema
} from "../shared/schema.js";
import session from "express-session";
import { registerProjectTrackerRoutes, listProjectsForJurisdiction } from "./project-tracker-routes.js";
import { registerPMToolRoutes } from "./pm-tool-routes.js";
import riskManagementRoutes from "./risk-management-routes.js";
import notificationRoutes from "./notification-routes.js";
import memorialRoutes from "./memorial-routes.js";
import bcrypt from "bcryptjs";

// Authentication middleware
const requireAuth = (req: any, res: any, next: any) => {
  if (!req.session?.user) {
    return res.status(401).json({ error: "Authentication required" });
  }
  req.user = req.session.user;
  next();
};

const requireStaff = (req: any, res: any, next: any) => {
  if (!req.user || !["staff", "admin", "super_admin"].includes(req.user.role)) {
    return res.status(403).json({ error: "Staff access required" });
  }
  next();
};

const requireRDCManager = (req: any, res: any, next: any) => {
  if (!req.user || !["rdc_manager", "minister", "admin", "super_admin"].includes(req.user.role)) {
    return res.status(403).json({ error: "RDC Manager access required" });
  }
  next();
};

const requireMinister = (req: any, res: any, next: any) => {
  if (!req.user || !["minister", "admin", "super_admin"].includes(req.user.role)) {
    return res.status(403).json({ error: "Minister access required" });
  }
  next();
};

export async function registerRoutes(app: Express): Promise<Server> {

  // Initialize default users for testing
  const initializeUsers = async () => {
    try {
      // Check if users already exist
      // A real database never gets accounts with a known password: there the
      // starting password must come from INITIAL_STAFF_PASSWORD.
      const configuredPassword = process.env.INITIAL_STAFF_PASSWORD?.trim() || "";
      if (isDatabaseConfigured && configuredPassword.length < 12) {
        console.warn("WARNING: INITIAL_STAFF_PASSWORD is not set (or is under 12 characters). No starting staff accounts were created.");
        return;
      }
      // "jurisdiction-1" only exists in the in-memory sample data
      const jurisdictionId = isDatabaseConfigured ? null : "jurisdiction-1";

      const existingUser = await storage.getUserByUsername("pm");
      if (!existingUser) {
        const defaultPassword = await bcrypt.hash(configuredPassword || "password", 10);

        // Create default PM user
        await storage.createUser({
          username: "pm",
          email: "pm@guyana.gov",
          fullName: "Project Manager",
          password: defaultPassword,
          role: "pm",
          jurisdictionId,
          phone: "+592-123-4567"
        });

        // Create default RDC Manager
        await storage.createUser({
          username: "rdc_manager",
          email: "rdc@guyana.gov",
          fullName: "RDC Senior Manager",
          password: defaultPassword,
          role: "rdc_manager",
          jurisdictionId,
          phone: "+592-123-4568"
        });

        // Create default Minister
        await storage.createUser({
          username: "minister",
          email: "minister@guyana.gov",
          fullName: "Minister of Local Government",
          password: defaultPassword,
          role: "minister",
          jurisdictionId,
          phone: "+592-123-4569"
        });

        console.log("✅ Default users created for testing");
      }
    } catch (error) {
      console.error("❌ Error initializing users:", error);
    }
  };

  // Initialize users
  await initializeUsers();

  // Authentication endpoints
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password required" });
      }
      
      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      req.session.user = {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        jurisdictionId: user.jurisdictionId || undefined
      };
      
      res.json({ 
        user: req.session.user,
        message: "Login successful" 
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Could not log out" });
      }
      res.json({ message: "Logout successful" });
    });
  });

  // Used by the deploy pipeline to confirm which build is live
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, version: process.env.BUILD_COMMIT || "dev" });
  });

  app.get("/api/auth/me", (req, res) => {
    if (req.session?.user) {
      res.json({ user: req.session.user });
    } else {
      res.status(401).json({ error: "Not authenticated" });
    }
  });

  // Public/Citizen endpoints (no auth required)
  app.get("/api/jurisdictions", async (req, res) => {
    try {
      const jurisdictions = await storage.listJurisdictions();
      res.json(jurisdictions);
    } catch (error) {
      console.error("Error fetching jurisdictions:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/jurisdictions/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const jurisdiction = await storage.getJurisdiction(id);
      if (!jurisdiction) {
        return res.status(404).json({ error: "Jurisdiction not found" });
      }
      res.json(jurisdiction);
    } catch (error) {
      console.error("Error fetching jurisdiction:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/jurisdictions/:id/issues", async (req, res) => {
    try {
      const { id } = req.params;
      const { status, category, page = 1, limit = 20 } = req.query;
      
      const issues = await storage.listIssues(id, {
        status: status as string,
        category: category as string,
        page: parseInt(page as string),
        limit: parseInt(limit as string)
      });
      res.json(issues);
    } catch (error) {
      console.error("Error fetching issues:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/jurisdictions/:id/announcements", async (req, res) => {
    try {
      const { id } = req.params;
      const announcements = await storage.listAnnouncements(id);
      res.json(announcements);
    } catch (error) {
      console.error("Error fetching announcements:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/jurisdictions/:id/issues", async (req, res) => {
    try {
      const { id } = req.params;
      const issueData = {
        ...req.body,
        jurisdictionId: id,
        citizenId: req.session?.user?.id || null
      };
      
      const issue = await storage.createIssue(issueData);
      res.status(201).json(issue);
    } catch (error) {
      console.error("Error creating issue:", error);
      res.status(400).json({ error: "Invalid issue data" });
    }
  });

  // HR Dashboard Summary
  app.get("/api/hr/summary", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const employee = await storage.getEmployeeByUserId(req.user.id);
      if (!employee) {
        return res.status(404).json({ error: "Employee record not found" });
      }

      const summary = await storage.getEmployeeSummary(employee.id);
      if (!summary) {
        return res.status(404).json({ error: "Employee summary not found" });
      }

      res.json(summary);
    } catch (error) {
      console.error("Error fetching employee summary:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Timesheet routes
  app.get("/api/hr/timesheets", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const employee = await storage.getEmployeeByUserId(req.user.id);
      if (!employee) {
        return res.status(404).json({ error: "Employee record not found" });
      }

      const limit = parseInt(req.query.limit as string) || 10;
      const timesheets = await storage.listTimesheets(employee.id, limit);
      
      // Get entries for each timesheet
      const timesheetsWithEntries = await Promise.all(
        timesheets.map(async (timesheet) => {
          const entries = await storage.getTimesheetEntries(timesheet.id);
          return { ...timesheet, entries };
        })
      );

      res.json(timesheetsWithEntries);
    } catch (error) {
      console.error("Error fetching timesheets:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/hr/timesheets/current", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const employee = await storage.getEmployeeByUserId(req.user.id);
      if (!employee) {
        return res.status(404).json({ error: "Employee record not found" });
      }

      const timesheet = await storage.getCurrentTimesheet(employee.id);
      if (!timesheet) {
        return res.status(404).json({ error: "No current timesheet found" });
      }

      const entries = await storage.getTimesheetEntries(timesheet.id);
      res.json({ ...timesheet, entries });
    } catch (error) {
      console.error("Error fetching current timesheet:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/hr/timesheets", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const employee = await storage.getEmployeeByUserId(req.user.id);
      if (!employee) {
        return res.status(404).json({ error: "Employee record not found" });
      }

      const timesheetData = insertTimesheetSchema.parse({
        ...req.body,
        employeeId: employee.id
      });

      const timesheet = await storage.createTimesheet(timesheetData);
      res.status(201).json(timesheet);
    } catch (error) {
      console.error("Error creating timesheet:", error);
      res.status(400).json({ error: "Invalid timesheet data" });
    }
  });

  app.post("/api/hr/timesheets/:id/entries", requireAuth, requireStaff, async (req, res) => {
    try {
      const { id: timesheetId } = req.params;
      
      const entryData = insertTimesheetEntrySchema.parse({
        ...req.body,
        timesheetId
      });

      const entry = await storage.createTimesheetEntry(entryData);
      res.status(201).json(entry);
    } catch (error) {
      console.error("Error creating timesheet entry:", error);
      res.status(400).json({ error: "Invalid entry data" });
    }
  });

  // Paystub routes
  app.get("/api/hr/paystubs", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const employee = await storage.getEmployeeByUserId(req.user.id);
      if (!employee) {
        return res.status(404).json({ error: "Employee record not found" });
      }

      const limit = parseInt(req.query.limit as string) || 10;
      const paystubs = await storage.listPaystubs(employee.id, limit);
      res.json(paystubs);
    } catch (error) {
      console.error("Error fetching paystubs:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Leave routes
  app.get("/api/hr/leave/balances", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const employee = await storage.getEmployeeByUserId(req.user.id);
      if (!employee) {
        return res.status(404).json({ error: "Employee record not found" });
      }

      const year = parseInt(req.query.year as string) || new Date().getFullYear();
      const balances = await storage.getLeaveBalances(employee.id, year);
      res.json(balances);
    } catch (error) {
      console.error("Error fetching leave balances:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/hr/leave/requests", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const employee = await storage.getEmployeeByUserId(req.user.id);
      if (!employee) {
        return res.status(404).json({ error: "Employee record not found" });
      }

      const limit = parseInt(req.query.limit as string) || 10;
      const requests = await storage.listLeaveRequests(employee.id, limit);
      res.json(requests);
    } catch (error) {
      console.error("Error fetching leave requests:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/hr/leave/requests", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const employee = await storage.getEmployeeByUserId(req.user.id);
      if (!employee) {
        return res.status(404).json({ error: "Employee record not found" });
      }

      const requestData = insertLeaveRequestSchema.parse({
        ...req.body,
        employeeId: employee.id
      });

      const request = await storage.createLeaveRequest(requestData);
      res.status(201).json(request);
    } catch (error) {
      console.error("Error creating leave request:", error);
      res.status(400).json({ error: "Invalid leave request data" });
    }
  });

  // Manager approval routes
  app.get("/api/hr/approvals", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }
      // For now, anyone with staff role can see pending approvals
      // In real implementation, check if user is a manager
      const approvals = await storage.listPendingApprovals(req.user.id);
      res.json(approvals);
    } catch (error) {
      console.error("Error fetching pending approvals:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Timesheet submit
  app.post("/api/hr/timesheets/:id/submit", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) return res.status(401).json({ error: "Authentication required" });
      const result = await storage.submitTimesheet(req.params.id, req.user.id);
      if (!result) return res.status(400).json({ error: "Cannot submit timesheet" });
      res.json(result);
    } catch (error) {
      console.error("Error submitting timesheet:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Timesheet approve
  app.post("/api/hr/timesheets/:id/approve", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) return res.status(401).json({ error: "Authentication required" });
      const result = await storage.approveTimesheet(req.params.id, req.user.id, req.body.comments);
      if (!result) return res.status(400).json({ error: "Cannot approve timesheet" });
      res.json(result);
    } catch (error) {
      console.error("Error approving timesheet:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Timesheet reject
  app.post("/api/hr/timesheets/:id/reject", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) return res.status(401).json({ error: "Authentication required" });
      if (!req.body.comments) return res.status(400).json({ error: "Comments required for rejection" });
      const result = await storage.rejectTimesheet(req.params.id, req.user.id, req.body.comments);
      if (!result) return res.status(400).json({ error: "Cannot reject timesheet" });
      res.json(result);
    } catch (error) {
      console.error("Error rejecting timesheet:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Leave request approve/reject
  app.post("/api/hr/leave/requests/:id/approve", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) return res.status(401).json({ error: "Authentication required" });
      const requests = await storage.listPendingApprovals(req.user.id);
      const leaveRequest = requests.leaveRequests.find((r: any) => r.id === req.params.id);
      if (!leaveRequest) return res.status(404).json({ error: "Leave request not found" });

      // Update status directly in storage
      (leaveRequest as any).status = "approved";
      (leaveRequest as any).approvedById = req.user.id;
      (leaveRequest as any).approvedAt = new Date();
      (leaveRequest as any).comments = req.body.comments || null;
      res.json(leaveRequest);
    } catch (error) {
      console.error("Error approving leave request:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/hr/leave/requests/:id/reject", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) return res.status(401).json({ error: "Authentication required" });
      if (!req.body.comments) return res.status(400).json({ error: "Comments required for rejection" });
      const requests = await storage.listPendingApprovals(req.user.id);
      const leaveRequest = requests.leaveRequests.find((r: any) => r.id === req.params.id);
      if (!leaveRequest) return res.status(404).json({ error: "Leave request not found" });

      (leaveRequest as any).status = "rejected";
      (leaveRequest as any).approvedById = req.user.id;
      (leaveRequest as any).approvedAt = new Date();
      (leaveRequest as any).comments = req.body.comments;
      res.json(leaveRequest);
    } catch (error) {
      console.error("Error rejecting leave request:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Employee Summary endpoint
  app.get("/api/hr/employee/summary", requireAuth, async (req, res) => {
    try {
      const employeeId = req.user?.employeeId;
      if (!employeeId) {
        return res.status(400).json({ error: "Employee ID required" });
      }
      
      const summary = await storage.getEmployeeSummary(employeeId);
      res.json(summary);
    } catch (error) {
      console.error("Error fetching employee summary:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Employee Directory routes
  app.get("/api/hr/employees", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }

      // Parse and validate query parameters using zod schema
      const filters = directoryFiltersSchema.parse({
        query: req.query.query || undefined,
        department: req.query.department || undefined,
        role: req.query.role || undefined,
        status: req.query.status || "active",
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 20,
        sortBy: req.query.sortBy || "name",
        sortOrder: req.query.sortOrder || "asc",
      });

      const response = await storage.listEmployees(filters, req.user.id);
      res.json(response);
    } catch (error) {
      console.error("Error fetching employees:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/hr/employees/:id", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const { id } = req.params;
      const employee = await storage.getEmployeeWithUser(id, req.user.id);
      
      if (!employee) {
        return res.status(404).json({ error: "Employee not found" });
      }

      res.json(employee);
    } catch (error) {
      console.error("Error fetching employee details:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/hr/org/tree", requireAuth, requireStaff, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const rootEmployeeId = req.query.rootEmployeeId as string || undefined;
      const depth = parseInt(req.query.depth as string) || 3;

      const orgTree = await storage.getOrgTree(rootEmployeeId, depth);
      res.json(orgTree);
    } catch (error) {
      console.error("Error fetching organizational tree:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // RDC Manager Dashboard endpoint
  app.get("/api/rdc/dashboard", requireAuth, requireRDCManager, async (req, res) => {
    try {
      // Get user's jurisdiction
      const userJurisdictionId = req.user!.jurisdictionId;
      if (!userJurisdictionId) {
        return res.status(400).json({ error: "User not assigned to a jurisdiction" });
      }

      // Get jurisdiction details
      const jurisdiction = await storage.getJurisdiction(userJurisdictionId);
      if (!jurisdiction) {
        return res.status(404).json({ error: "Jurisdiction not found" });
      }

      // Get projects for this jurisdiction
      const allProjects = await listProjectsForJurisdiction(userJurisdictionId);
      const pms: { id: string; role: string; fullName?: string; username: string; [key: string]: any }[] = [];

      // Calculate aggregated statistics
      const totalProjects = allProjects.length;
      const totalBudget = allProjects.reduce((sum, project) => sum + Number(project.budgetAllocated || 0), 0);
      const totalSpent = allProjects.reduce((sum, project) => sum + Number(project.budgetSpent || 0), 0);
      const activeProjects = allProjects.filter(project => project.status === 'in_progress').length;
      const completedProjects = allProjects.filter(project => project.status === 'completed').length;

      const dashboard = {
        jurisdiction: jurisdiction,
        summary: {
          totalPMs: pms.length,
          totalProjects,
          activeProjects,
          completedProjects,
          totalBudget,
          totalSpent,
          budgetUtilization: totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0,
          projectCompletionRate: totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0
        },
        pms: [],
        recentActivity: []
      };

      res.json(dashboard);
    } catch (error) {
      console.error("RDC Dashboard error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Ministerial Dashboard endpoint
  app.get("/api/ministerial/dashboard", requireAuth, requireMinister, async (req, res) => {
    try {

      // Get all jurisdictions (RDCs)
      const jurisdictions = await storage.listJurisdictions();
      
      // Get summary statistics for each RDC
      const rdcStats = await Promise.all(
        jurisdictions.map(async (rdc) => {
          const issues = await storage.listIssues(rdc.id);
          const announcements = await storage.listAnnouncements(rdc.id);
          
          // Count issues by status
          const issueStats = {
            total: issues.length,
            submitted: issues.filter(i => i.status === "submitted").length,
            inProgress: issues.filter(i => i.status === "in_progress").length,
            resolved: issues.filter(i => i.status === "resolved").length,
            urgent: issues.filter(i => i.priority === "urgent").length,
          };

          return {
            id: rdc.id,
            name: rdc.name,
            description: rdc.description,
            contactEmail: rdc.contactEmail,
            contactPhone: rdc.contactPhone,
            address: rdc.address,
            issueStats,
            announcementCount: announcements.length,
            lastUpdated: new Date().toISOString()
          };
        })
      );

      // Calculate overall statistics
      const overallStats = {
        totalRDCs: rdcStats.length,
        totalIssues: rdcStats.reduce((sum, rdc) => sum + rdc.issueStats.total, 0),
        urgentIssues: rdcStats.reduce((sum, rdc) => sum + rdc.issueStats.urgent, 0),
        resolvedIssues: rdcStats.reduce((sum, rdc) => sum + rdc.issueStats.resolved, 0),
        totalAnnouncements: rdcStats.reduce((sum, rdc) => sum + rdc.announcementCount, 0),
        averageResolutionRate: rdcStats.length > 0 
          ? (rdcStats.reduce((sum, rdc) => sum + rdc.issueStats.resolved, 0) / 
             rdcStats.reduce((sum, rdc) => sum + rdc.issueStats.total, 0) * 100).toFixed(1)
          : "0.0"
      };

      res.json({
        overallStats,
        rdcStats,
        lastUpdated: new Date().toISOString()
      });
    } catch (error) {
      console.error("Error fetching ministerial dashboard data:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Register Project Tracker routes
  registerProjectTrackerRoutes(app);
  
  // Register PM Tool routes
  registerPMToolRoutes(app);
  
  // Register Risk Management routes
  app.use(riskManagementRoutes);
  
  // Register Notification routes
  app.use(notificationRoutes);

  // Memorial page (public, no auth)
  app.use(memorialRoutes);

  const httpServer = createServer(app);

  return httpServer;
}

// Report generation helper functions
function generateWeeklyProgressReport(project: any, healthData: any, resourceData: any, currentDate: Date) {
  return {
    reportType: 'weekly_progress',
    generatedAt: currentDate.toISOString(),
    project: {
      id: project.id,
      name: project.name,
      category: project.category,
      progressPercentage: project.progressPercentage,
      status: project.status
    },
    summary: {
      period: 'Weekly Progress Report',
      overallStatus: healthData ? (healthData.overallScore >= 70 ? 'Good' : healthData.overallScore >= 50 ? 'Fair' : 'Poor') : 'Unknown',
      keyMetrics: {
        progress: `${project.progressPercentage}%`,
        healthScore: healthData ? `${healthData.overallScore}/100` : 'N/A',
        resourceUtilization: resourceData ? `${resourceData.resourceUtilization}%` : 'N/A'
      }
    },
    sections: {
      projectOverview: {
        title: 'Project Overview',
        content: `Project "${project.name}" is ${project.progressPercentage}% complete. The project is currently in ${project.status} status.`,
        metrics: {
          budgetUtilization: project.budgetSpent && project.budgetAllocated ?
            `${((project.budgetSpent / project.budgetAllocated) * 100).toFixed(1)}%` : 'N/A',
          daysRemaining: Math.ceil((new Date(project.plannedEndDate || project.plannedStartDate).getTime() - currentDate.getTime()) / (1000 * 60 * 60 * 24)),
          riskLevel: healthData ? healthData.dimensions.risk.score : 'N/A'
        }
      },
      healthAssessment: healthData ? {
        title: 'Health Assessment',
        overallScore: healthData.overallScore,
        status: healthData.healthStatus,
        dimensions: healthData.dimensions,
        recommendations: healthData.recommendations
      } : null,
      resourceStatus: resourceData ? {
        title: 'Resource Status',
        utilization: resourceData.resourceUtilization,
        gaps: resourceData.resourceGaps.length,
        recommendations: resourceData.recommendations
      } : null
    },
    recommendations: [
      'Continue monitoring project progress',
      'Address any identified resource gaps',
      'Review health assessment recommendations'
    ]
  };
}

function generateMonthlyExecutiveReport(project: any, healthData: any, resourceData: any, riskData: any, currentDate: Date) {
  return {
    reportType: 'monthly_executive',
    generatedAt: currentDate.toISOString(),
    executiveSummary: {
      projectName: project.name,
      period: currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      keyHighlights: [
        `Project is ${project.progressPercentage}% complete`,
        healthData ? `Health score: ${healthData.overallScore}/100` : 'Health data unavailable',
        riskData ? `Risk level: ${riskData.riskLevel.toFixed(1)}%` : 'Risk data unavailable'
      ],
      criticalIssues: [],
      upcomingMilestones: [
        'Planning Phase completion',
        'Execution Phase completion',
        'Testing Phase completion',
        'Final Review and handover'
      ]
    },
    performanceMetrics: {
      progress: {
        current: project.progressPercentage,
        target: 100,
        status: project.progressPercentage >= 80 ? 'On Track' : project.progressPercentage >= 60 ? 'Good Progress' : 'Needs Attention'
      },
      budget: project.budgetSpent && project.budgetAllocated ? {
        spent: project.budgetSpent,
        allocated: project.budgetAllocated,
        utilization: ((project.budgetSpent / project.budgetAllocated) * 100).toFixed(1),
        status: (project.budgetSpent / project.budgetAllocated) > 1.1 ? 'Over Budget' : (project.budgetSpent / project.budgetAllocated) > 0.9 ? 'Approaching Limit' : 'Within Budget'
      } : null,
      timeline: {
        daysRemaining: Math.ceil((new Date(project.plannedEndDate || project.plannedStartDate).getTime() - currentDate.getTime()) / (1000 * 60 * 60 * 24)),
        status: Math.ceil((new Date(project.plannedEndDate || project.plannedStartDate).getTime() - currentDate.getTime()) / (1000 * 60 * 60 * 24)) > 30 ? 'On Track' : 'Approaching Deadline'
      }
    },
    risksAndIssues: riskData ? {
      currentRiskLevel: riskData.riskLevel,
      trend: riskData.trendDirection,
      topConcerns: riskData.riskPatterns?.slice(0, 3).map((p: any) => p.pattern) || [],
      mitigationActions: riskData.recommendations || []
    } : null,
    recommendations: [
      'Continue current progress trajectory',
      'Monitor budget utilization closely',
      'Address identified risk patterns',
      'Ensure resource allocation meets project needs'
    ]
  };
}

function generateRiskAssessmentReport(project: any, riskData: any, escalationData: any, currentDate: Date) {
  return {
    reportType: 'risk_assessment',
    generatedAt: currentDate.toISOString(),
    riskOverview: riskData ? {
      currentRiskLevel: riskData.riskLevel,
      riskTrend: riskData.riskTrend,
      trendDirection: riskData.trendDirection,
      escalationProbability: riskData.escalationProbability,
      confidence: riskData.confidence
    } : null,
    riskPatterns: riskData ? riskData.riskPatterns : [],
    escalationStatus: escalationData ? {
      activeEscalations: escalationData.escalationSummary.totalEscalations,
      criticalEscalations: escalationData.escalationSummary.criticalEscalations,
      currentEscalations: escalationData.activeEscalations.map((e: any) => ({
        type: e.type,
        severity: e.severity,
        title: e.title,
        stakeholders: e.stakeholders
      }))
    } : null,
    riskAnalysis: {
      projectFactors: {
        category: project.category,
        size: project.budgetAllocated ? (project.budgetAllocated > 10000000 ? 'Large' : 'Medium') : 'Small',
        complexity: project.category === 'infrastructure' ? 'High' : 'Medium',
        currentProgress: project.progressPercentage
      },
      riskIndicators: riskData ? riskData.insights.correlationFactors : [],
      mitigationStrategies: riskData ? riskData.recommendations : []
    },
    recommendations: [
      'Implement identified mitigation strategies',
      'Monitor risk trends closely',
      'Address escalation concerns promptly',
      'Review risk patterns and adjust project approach'
    ]
  };
}

function generateBudgetTrackingReport(project: any, healthData: any, currentDate: Date) {
  const budgetUtilization = project.budgetSpent && project.budgetAllocated ?
    (project.budgetSpent / project.budgetAllocated) * 100 : 0;

  return {
    reportType: 'budget_tracking',
    generatedAt: currentDate.toISOString(),
    budgetOverview: {
      allocated: project.budgetAllocated || 0,
      spent: project.budgetSpent || 0,
      utilization: budgetUtilization.toFixed(2),
      remaining: (project.budgetAllocated || 0) - (project.budgetSpent || 0)
    },
    budgetStatus: {
      status: budgetUtilization > 110 ? 'Critical - Over Budget' :
              budgetUtilization > 100 ? 'Warning - Near Budget Limit' :
              budgetUtilization > 90 ? 'Caution - Approaching Limit' :
              'Good - Within Budget',
      riskLevel: budgetUtilization > 110 ? 'High' :
                budgetUtilization > 100 ? 'Medium' :
                budgetUtilization > 90 ? 'Low' : 'None'
    },
    budgetAnalysis: {
      efficiency: project.progressPercentage > 0 ? (budgetUtilization / project.progressPercentage * 100).toFixed(1) : 'N/A',
      forecast: {
        estimatedFinalCost: project.budgetAllocated ? (project.budgetSpent / (project.progressPercentage / 100)) : 0,
        variance: project.budgetAllocated ? ((project.budgetSpent / (project.progressPercentage / 100)) - project.budgetAllocated) : 0
      }
    },
    recommendations: budgetUtilization > 100 ? [
      'Immediate budget review required',
      'Implement cost control measures',
      'Consider scope adjustments',
      'Escalate to senior management'
    ] : budgetUtilization > 90 ? [
      'Monitor spending closely',
      'Review remaining budget allocation',
      'Prepare contingency plans',
      'Consider efficiency improvements'
    ] : [
      'Continue current budget management',
      'Track spending against milestones',
      'Maintain cost control measures'
    ],
    healthCorrelation: healthData ? {
      budgetHealth: healthData.dimensions.budget.score,
      overallImpact: healthData.dimensions.budget.score < 70 ? 'Budget issues affecting project health' : 'Budget management supporting project health'
    } : null
  };
}
