import { mysqlTable, text, mediumtext, varchar, timestamp, datetime, int, serial, boolean, mysqlEnum, decimal, date, primaryKey } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enum values
export const issueStatusValues = ["submitted", "acknowledged", "in_progress", "resolved", "closed"] as const;
export const issuePriorityValues = ["low", "medium", "high", "urgent"] as const;
export const issueCategoryValues = ["roads", "drainage", "utilities", "waste", "lighting", "parks", "other"] as const;
export const userRoleValues = ["citizen", "staff", "pm", "rdc_manager", "minister", "admin", "super_admin"] as const;
export const timesheetStatusValues = ["draft", "submitted", "approved", "rejected"] as const;
export const leaveTypeValues = ["vacation", "sick", "personal", "bereavement", "maternity", "paternity"] as const;
export const leaveStatusValues = ["pending", "approved", "denied"] as const;
export const paystubStatusValues = ["pending", "issued", "corrected"] as const;
export const employmentTypeValues = ["hourly", "salaried"] as const;
export const entryCategoryValues = ["admin", "field", "training"] as const;

// Tables
export const jurisdictions = mysqlTable("jurisdictions", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  identifier: varchar("identifier", { length: 32 }).notNull(), // e.g., "RDC1", "RDC2", "RDC3"
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  contactEmail: varchar("contact_email", { length: 255 }),
  contactPhone: varchar("contact_phone", { length: 64 }),
  address: text("address"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = mysqlTable("users", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  username: varchar("username", { length: 100 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 64 }),
  role: mysqlEnum("role", userRoleValues).default("citizen").notNull(),
  jurisdictionId: varchar("jurisdiction_id", { length: 64 }).references(() => jurisdictions.id),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const issues = mysqlTable("issues", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),
  category: mysqlEnum("category", issueCategoryValues).notNull(),
  priority: mysqlEnum("priority", issuePriorityValues).default("medium").notNull(),
  status: mysqlEnum("status", issueStatusValues).default("submitted").notNull(),
  location: text("location").notNull(),
  citizenId: varchar("citizen_id", { length: 64 }).references(() => users.id), // null for anonymous reports
  jurisdictionId: varchar("jurisdiction_id", { length: 64 }).references(() => jurisdictions.id).notNull(),
  assignedToId: varchar("assigned_to_id", { length: 64 }).references(() => users.id),
  resolutionNotes: text("resolution_notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const announcements = mysqlTable("announcements", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  jurisdictionId: varchar("jurisdiction_id", { length: 64 }).references(() => jurisdictions.id).notNull(),
  authorId: varchar("author_id", { length: 64 }).references(() => users.id).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const employees = mysqlTable("employees", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 64 }).references(() => users.id).notNull(),
  employeeId: varchar("employee_id", { length: 64 }).notNull().unique(),
  department: varchar("department", { length: 255 }).notNull(),
  position: varchar("position", { length: 255 }).notNull(),
  salary: int("salary"),
  employmentType: mysqlEnum("employment_type", employmentTypeValues).default("salaried").notNull(),
  hourlyRate: decimal("hourly_rate", { precision: 8, scale: 2 }),
  overtimeMultiplier: decimal("overtime_multiplier", { precision: 3, scale: 2 }).default("1.5").notNull(),
  hireDate: datetime("hire_date").notNull(),
  managerId: varchar("manager_id", { length: 64 }).references((): any => employees.id),
  isActive: boolean("is_active").default(true).notNull(),
  jurisdictionId: varchar("jurisdiction_id", { length: 64 }).references(() => jurisdictions.id).notNull(),
});

export const timesheets = mysqlTable("timesheets", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 64 }).references(() => employees.id).notNull(),
  weekEnding: date("week_ending", { mode: "string" }).notNull(),
  periodStart: date("period_start", { mode: "string" }).notNull(),
  totalHours: decimal("total_hours", { precision: 5, scale: 2 }).default("0").notNull(),
  regularHours: decimal("regular_hours", { precision: 5, scale: 2 }).default("0").notNull(),
  overtimeHours: decimal("overtime_hours", { precision: 5, scale: 2 }).default("0").notNull(),
  status: mysqlEnum("status", timesheetStatusValues).default("draft").notNull(),
  comments: text("comments"),
  managerComments: text("manager_comments"),
  locked: boolean("locked").default(false).notNull(),
  submittedAt: datetime("submitted_at"),
  approvedAt: datetime("approved_at"),
  approvedById: varchar("approved_by_id", { length: 64 }).references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const projects = mysqlTable("projects", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  code: varchar("code", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  department: varchar("department", { length: 255 }).notNull(),
  category: varchar("category", { length: 255 }),
  billable: boolean("billable").default(false).notNull(),
  active: boolean("active").default(true).notNull(),
  status: varchar("status", { length: 32 }).default("planned"),
  jurisdictionId: varchar("jurisdiction_id", { length: 64 }).references(() => jurisdictions.id).notNull(),
  assignedTo: varchar("assigned_to", { length: 64 }),
  plannedStartDate: datetime("planned_start_date"),
  plannedEndDate: datetime("planned_end_date"),
  budgetAllocated: decimal("budget_allocated", { precision: 12, scale: 2 }),
  budgetSpent: decimal("budget_spent", { precision: 12, scale: 2 }),
  progressPercentage: int("progress_percentage").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const timesheetEntries = mysqlTable("timesheet_entries", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  timesheetId: varchar("timesheet_id", { length: 64 }).references(() => timesheets.id).notNull(),
  projectId: varchar("project_id", { length: 64 }).references(() => projects.id),
  workDate: date("work_date", { mode: "string" }).notNull(),
  hoursWorked: decimal("hours_worked", { precision: 4, scale: 2 }).notNull(),
  overtimeHours: decimal("overtime_hours", { precision: 4, scale: 2 }).default("0").notNull(),
  category: mysqlEnum("category", entryCategoryValues).default("field").notNull(),
  costCenter: varchar("cost_center", { length: 64 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const paystubs = mysqlTable("paystubs", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 64 }).references(() => employees.id).notNull(),
  payPeriodStart: date("pay_period_start", { mode: "string" }).notNull(),
  payPeriodEnd: date("pay_period_end", { mode: "string" }).notNull(),
  payDate: date("pay_date", { mode: "string" }).notNull(),
  grossPay: decimal("gross_pay", { precision: 10, scale: 2 }).notNull(),
  federalTax: decimal("federal_tax", { precision: 10, scale: 2 }).default("0").notNull(),
  stateTax: decimal("state_tax", { precision: 10, scale: 2 }).default("0").notNull(),
  socialSecurity: decimal("social_security", { precision: 10, scale: 2 }).default("0").notNull(),
  medicare: decimal("medicare", { precision: 10, scale: 2 }).default("0").notNull(),
  retirement: decimal("retirement", { precision: 10, scale: 2 }).default("0").notNull(),
  healthcare: decimal("healthcare", { precision: 10, scale: 2 }).default("0").notNull(),
  otherDeductions: decimal("other_deductions", { precision: 10, scale: 2 }).default("0").notNull(),
  netPay: decimal("net_pay", { precision: 10, scale: 2 }).notNull(),
  status: mysqlEnum("status", paystubStatusValues).default("pending").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const leaveBalances = mysqlTable("leave_balances", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 64 }).references(() => employees.id).notNull(),
  leaveType: mysqlEnum("leave_type", leaveTypeValues).notNull(),
  totalAllowed: decimal("total_allowed", { precision: 5, scale: 2 }).notNull(),
  usedHours: decimal("used_hours", { precision: 5, scale: 2 }).default("0").notNull(),
  remainingHours: decimal("remaining_hours", { precision: 5, scale: 2 }).notNull(),
  carryoverHours: decimal("carryover_hours", { precision: 5, scale: 2 }).default("0").notNull(),
  year: int("year").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const leaveRequests = mysqlTable("leave_requests", {
  id: varchar("id", { length: 64 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 64 }).references(() => employees.id).notNull(),
  leaveType: mysqlEnum("leave_type", leaveTypeValues).notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  hoursRequested: decimal("hours_requested", { precision: 5, scale: 2 }).notNull(),
  reason: text("reason"),
  status: mysqlEnum("status", leaveStatusValues).default("pending").notNull(),
  approvedById: varchar("approved_by_id", { length: 64 }).references(() => users.id),
  approvedAt: datetime("approved_at"),
  comments: text("comments"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Project-management records (tracked projects, schedules, risks, notifications
// and so on), stored as one JSON document per row. See server/record-store.ts.
export const pmRecords = mysqlTable("pm_records", {
  collection: varchar("collection", { length: 64 }).notNull(),
  id: varchar("id", { length: 128 }).notNull(),
  data: mediumtext("data").notNull(),
  seq: serial("seq"), // insertion order
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
}, (table) => [primaryKey({ columns: [table.collection, table.id] })]);

// Insert schemas
export const insertJurisdictionSchema = createInsertSchema(jurisdictions).omit({
  id: true,
  createdAt: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertIssueSchema = createInsertSchema(issues).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAnnouncementSchema = createInsertSchema(announcements).omit({
  id: true,
  createdAt: true,
});

export const insertEmployeeSchema = createInsertSchema(employees).omit({
  id: true,
});

export const insertTimesheetSchema = createInsertSchema(timesheets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTimesheetEntrySchema = createInsertSchema(timesheetEntries).omit({
  id: true,
  createdAt: true,
});

export const insertPaystubSchema = createInsertSchema(paystubs).omit({
  id: true,
  createdAt: true,
});

export const insertLeaveBalanceSchema = createInsertSchema(leaveBalances).omit({
  id: true,
  updatedAt: true,
});

export const insertLeaveRequestSchema = createInsertSchema(leaveRequests).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});


// Employee Directory Schemas
export const directoryFiltersSchema = z.object({
  query: z.string().optional(),
  department: z.string().optional(),
  role: z.enum(["citizen", "staff", "pm", "rdc_manager", "minister", "admin", "super_admin"]).optional(),
  status: z.enum(["active", "inactive", "all"]).default("active"),
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
  sortBy: z.enum(["name", "department", "position", "hireDate"]).default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export type DirectoryFilters = z.infer<typeof directoryFiltersSchema>;

// Employee Directory Item (flattened join of employee + user data)
export type EmployeeDirectoryItem = {
  id: string;
  employeeId: string;
  fullName: string;
  department: string;
  position: string;
  role: "citizen" | "staff" | "pm" | "rdc_manager" | "minister" | "admin" | "super_admin";
  isActive: boolean;
  email: string;
  phone?: string;
  hireDate: string;
  salary?: number; // Only visible to admins
  managerId?: string;
  jurisdictionId: string;
};

// Organizational Chart Types
export type OrgChartNode = {
  id: string;
  employeeId: string;
  fullName: string;
  position: string;
  department: string;
  email: string;
  managerId?: string;
  children: OrgChartNode[];
};

export type DirectoryFacets = {
  departments: { value: string; count: number }[];
  roles: { value: string; count: number }[];
  statuses: { value: string; count: number }[];
};

export type DirectoryResponse = {
  employees: EmployeeDirectoryItem[];
  totalCount: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: DirectoryFacets;
};

// Types
export type InsertJurisdiction = z.infer<typeof insertJurisdictionSchema>;
export type Jurisdiction = typeof jurisdictions.$inferSelect;

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export type InsertIssue = z.infer<typeof insertIssueSchema>;
export type Issue = typeof issues.$inferSelect;

export type InsertAnnouncement = z.infer<typeof insertAnnouncementSchema>;
export type Announcement = typeof announcements.$inferSelect;

export type InsertEmployee = z.infer<typeof insertEmployeeSchema>;
export type Employee = typeof employees.$inferSelect;

export type InsertTimesheet = z.infer<typeof insertTimesheetSchema>;
export type Timesheet = typeof timesheets.$inferSelect;

export type InsertTimesheetEntry = z.infer<typeof insertTimesheetEntrySchema>;
export type TimesheetEntry = typeof timesheetEntries.$inferSelect;

export type InsertPaystub = z.infer<typeof insertPaystubSchema>;
export type Paystub = typeof paystubs.$inferSelect;

export type InsertLeaveBalance = z.infer<typeof insertLeaveBalanceSchema>;
export type LeaveBalance = typeof leaveBalances.$inferSelect;

export type InsertLeaveRequest = z.infer<typeof insertLeaveRequestSchema>;
export type LeaveRequest = typeof leaveRequests.$inferSelect;

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;


// Extended timesheet entry with project information
export type TimesheetEntryWithProject = TimesheetEntry & {
  project?: Project;
};

// Timesheet with detailed entries and employee information
export type DetailedTimesheet = Timesheet & {
  entries: TimesheetEntryWithProject[];
  employee: {
    fullName: string;
    employeeId: string;
    department: string;
    position: string;
    hourlyRate?: string;
    overtimeMultiplier: string;
  };
};

// For payroll export functionality
export type PayrollTimeEntry = {
  employeeId: string;
  employeeName: string;
  department: string;
  weekEnding: string;
  regularHours: string;
  overtimeHours: string;
  regularRate?: string;
  overtimeRate?: string;
  grossPay?: string;
  projectCode?: string;
  projectName?: string;
  category: "admin" | "field" | "training";
};