ALTER TABLE posts ADD COLUMN campus TEXT;
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN category TEXT NOT NULL DEFAULT 'DAILY';
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN state TEXT NOT NULL DEFAULT 'NONE';
--> statement-breakpoint
CREATE INDEX posts_wall ON posts(hidden,category,state,created DESC);
--> statement-breakpoint
CREATE INDEX posts_campus ON posts(hidden,campus,created DESC);
