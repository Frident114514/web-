ALTER TABLE comments ADD COLUMN parent_id TEXT;
--> statement-breakpoint
CREATE INDEX comments_parent ON comments(parent_id);
--> statement-breakpoint
CREATE TABLE inbox_reads (recipient TEXT NOT NULL, comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE, PRIMARY KEY(recipient,comment_id));
