CREATE TABLE `pm_records` (
	`collection` varchar(64) NOT NULL,
	`id` varchar(128) NOT NULL,
	`data` mediumtext NOT NULL,
	`seq` serial AUTO_INCREMENT,
	`updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pm_records_collection_id_pk` PRIMARY KEY(`collection`,`id`)
);
