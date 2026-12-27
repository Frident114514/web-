CREATE TABLE community_profile (owner TEXT PRIMARY KEY, profile TEXT NOT NULL UNIQUE, nickname TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE posts (id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, topics TEXT NOT NULL, photos TEXT NOT NULL, spot TEXT, location TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 1, hidden INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX posts_created ON posts(hidden,created DESC);
--> statement-breakpoint
CREATE INDEX posts_owner ON posts(owner,created DESC);
--> statement-breakpoint
CREATE INDEX posts_spot ON posts(spot,hidden,created DESC);
--> statement-breakpoint
CREATE TABLE pictures (id TEXT PRIMARY KEY, owner TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX pictures_owner ON pictures(owner,created);
--> statement-breakpoint
CREATE TABLE comments (id TEXT PRIMARY KEY, post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, owner TEXT NOT NULL, content TEXT NOT NULL, created INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX comments_post ON comments(post,created);
--> statement-breakpoint
CREATE TABLE reactions (post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, owner TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('like','save')), PRIMARY KEY(post,owner,kind));
--> statement-breakpoint
CREATE TABLE reports (target TEXT NOT NULL, kind TEXT NOT NULL, reporter TEXT NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(target,kind,reporter));
--> statement-breakpoint
CREATE TABLE write_budget (owner TEXT NOT NULL, bucket INTEGER NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY(owner,bucket));
