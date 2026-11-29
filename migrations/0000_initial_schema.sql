CREATE TABLE `announcements` (
	`id` varchar(64) NOT NULL,
	`title` varchar(255) NOT NULL,
	`content` text NOT NULL,
	`jurisdiction_id` varchar(64) NOT NULL,
	`author_id` varchar(64) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `announcements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employees` (
	`id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`employee_id` varchar(64) NOT NULL,
	`department` varchar(255) NOT NULL,
	`position` varchar(255) NOT NULL,
	`salary` int,
	`employment_type` enum('hourly','salaried') NOT NULL DEFAULT 'salaried',
	`hourly_rate` decimal(8,2),
	`overtime_multiplier` decimal(3,2) NOT NULL DEFAULT '1.5',
	`hire_date` datetime NOT NULL,
	`manager_id` varchar(64),
	`is_active` boolean NOT NULL DEFAULT true,
	`jurisdiction_id` varchar(64) NOT NULL,
	CONSTRAINT `employees_id` PRIMARY KEY(`id`),
	CONSTRAINT `employees_employee_id_unique` UNIQUE(`employee_id`)
);
--> statement-breakpoint
CREATE TABLE `issues` (
	`id` varchar(64) NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text NOT NULL,
	`category` enum('roads','drainage','utilities','waste','lighting','parks','other') NOT NULL,
	`priority` enum('low','medium','high','urgent') NOT NULL DEFAULT 'medium',
	`status` enum('submitted','acknowledged','in_progress','resolved','closed') NOT NULL DEFAULT 'submitted',
	`location` text NOT NULL,
	`citizen_id` varchar(64),
	`jurisdiction_id` varchar(64) NOT NULL,
	`assigned_to_id` varchar(64),
	`resolution_notes` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `issues_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `jurisdictions` (
	`id` varchar(64) NOT NULL,
	`identifier` varchar(32) NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`contact_email` varchar(255),
	`contact_phone` varchar(64),
	`address` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `jurisdictions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `leave_balances` (
	`id` varchar(64) NOT NULL,
	`employee_id` varchar(64) NOT NULL,
	`leave_type` enum('vacation','sick','personal','bereavement','maternity','paternity') NOT NULL,
	`total_allowed` decimal(5,2) NOT NULL,
	`used_hours` decimal(5,2) NOT NULL DEFAULT '0',
	`remaining_hours` decimal(5,2) NOT NULL,
	`carryover_hours` decimal(5,2) NOT NULL DEFAULT '0',
	`year` int NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `leave_balances_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `leave_requests` (
	`id` varchar(64) NOT NULL,
	`employee_id` varchar(64) NOT NULL,
	`leave_type` enum('vacation','sick','personal','bereavement','maternity','paternity') NOT NULL,
	`start_date` date NOT NULL,
	`end_date` date NOT NULL,
	`hours_requested` decimal(5,2) NOT NULL,
	`reason` text,
	`status` enum('pending','approved','denied') NOT NULL DEFAULT 'pending',
	`approved_by_id` varchar(64),
	`approved_at` datetime,
	`comments` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `leave_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `paystubs` (
	`id` varchar(64) NOT NULL,
	`employee_id` varchar(64) NOT NULL,
	`pay_period_start` date NOT NULL,
	`pay_period_end` date NOT NULL,
	`pay_date` date NOT NULL,
	`gross_pay` decimal(10,2) NOT NULL,
	`federal_tax` decimal(10,2) NOT NULL DEFAULT '0',
	`state_tax` decimal(10,2) NOT NULL DEFAULT '0',
	`social_security` decimal(10,2) NOT NULL DEFAULT '0',
	`medicare` decimal(10,2) NOT NULL DEFAULT '0',
	`retirement` decimal(10,2) NOT NULL DEFAULT '0',
	`healthcare` decimal(10,2) NOT NULL DEFAULT '0',
	`other_deductions` decimal(10,2) NOT NULL DEFAULT '0',
	`net_pay` decimal(10,2) NOT NULL,
	`status` enum('pending','issued','corrected') NOT NULL DEFAULT 'pending',
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `paystubs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` varchar(64) NOT NULL,
	`code` varchar(64) NOT NULL,
	`name` varchar(255) NOT NULL,
	`department` varchar(255) NOT NULL,
	`category` varchar(255),
	`billable` boolean NOT NULL DEFAULT false,
	`active` boolean NOT NULL DEFAULT true,
	`status` varchar(32) DEFAULT 'planned',
	`jurisdiction_id` varchar(64) NOT NULL,
	`assigned_to` varchar(64),
	`planned_start_date` datetime,
	`planned_end_date` datetime,
	`budget_allocated` decimal(12,2),
	`budget_spent` decimal(12,2),
	`progress_percentage` int DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `projects_id` PRIMARY KEY(`id`),
	CONSTRAINT `projects_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `timesheet_entries` (
	`id` varchar(64) NOT NULL,
	`timesheet_id` varchar(64) NOT NULL,
	`project_id` varchar(64),
	`work_date` date NOT NULL,
	`hours_worked` decimal(4,2) NOT NULL,
	`overtime_hours` decimal(4,2) NOT NULL DEFAULT '0',
	`category` enum('admin','field','training') NOT NULL DEFAULT 'field',
	`cost_center` varchar(64),
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `timesheet_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `timesheets` (
	`id` varchar(64) NOT NULL,
	`employee_id` varchar(64) NOT NULL,
	`week_ending` date NOT NULL,
	`period_start` date NOT NULL,
	`total_hours` decimal(5,2) NOT NULL DEFAULT '0',
	`regular_hours` decimal(5,2) NOT NULL DEFAULT '0',
	`overtime_hours` decimal(5,2) NOT NULL DEFAULT '0',
	`status` enum('draft','submitted','approved','rejected') NOT NULL DEFAULT 'draft',
	`comments` text,
	`manager_comments` text,
	`locked` boolean NOT NULL DEFAULT false,
	`submitted_at` datetime,
	`approved_at` datetime,
	`approved_by_id` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `timesheets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(64) NOT NULL,
	`username` varchar(100) NOT NULL,
	`password` varchar(255) NOT NULL,
	`email` varchar(255) NOT NULL,
	`full_name` varchar(255) NOT NULL,
	`phone` varchar(64),
	`role` enum('citizen','staff','pm','rdc_manager','minister','admin','super_admin') NOT NULL DEFAULT 'citizen',
	`jurisdiction_id` varchar(64),
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_username_unique` UNIQUE(`username`)
);
--> statement-breakpoint
ALTER TABLE `announcements` ADD CONSTRAINT `announcements_jurisdiction_id_jurisdictions_id_fk` FOREIGN KEY (`jurisdiction_id`) REFERENCES `jurisdictions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `announcements` ADD CONSTRAINT `announcements_author_id_users_id_fk` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `employees` ADD CONSTRAINT `employees_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `employees` ADD CONSTRAINT `employees_manager_id_employees_id_fk` FOREIGN KEY (`manager_id`) REFERENCES `employees`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `employees` ADD CONSTRAINT `employees_jurisdiction_id_jurisdictions_id_fk` FOREIGN KEY (`jurisdiction_id`) REFERENCES `jurisdictions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `issues` ADD CONSTRAINT `issues_citizen_id_users_id_fk` FOREIGN KEY (`citizen_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `issues` ADD CONSTRAINT `issues_jurisdiction_id_jurisdictions_id_fk` FOREIGN KEY (`jurisdiction_id`) REFERENCES `jurisdictions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `issues` ADD CONSTRAINT `issues_assigned_to_id_users_id_fk` FOREIGN KEY (`assigned_to_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `leave_balances` ADD CONSTRAINT `leave_balances_employee_id_employees_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `leave_requests` ADD CONSTRAINT `leave_requests_employee_id_employees_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `leave_requests` ADD CONSTRAINT `leave_requests_approved_by_id_users_id_fk` FOREIGN KEY (`approved_by_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `paystubs` ADD CONSTRAINT `paystubs_employee_id_employees_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `projects` ADD CONSTRAINT `projects_jurisdiction_id_jurisdictions_id_fk` FOREIGN KEY (`jurisdiction_id`) REFERENCES `jurisdictions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timesheet_entries` ADD CONSTRAINT `timesheet_entries_timesheet_id_timesheets_id_fk` FOREIGN KEY (`timesheet_id`) REFERENCES `timesheets`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timesheet_entries` ADD CONSTRAINT `timesheet_entries_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timesheets` ADD CONSTRAINT `timesheets_employee_id_employees_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timesheets` ADD CONSTRAINT `timesheets_approved_by_id_users_id_fk` FOREIGN KEY (`approved_by_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_jurisdiction_id_jurisdictions_id_fk` FOREIGN KEY (`jurisdiction_id`) REFERENCES `jurisdictions`(`id`) ON DELETE no action ON UPDATE no action;