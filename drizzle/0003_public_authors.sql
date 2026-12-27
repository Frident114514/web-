ALTER TABLE community_profile ADD COLUMN public_id TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX community_public_id ON community_profile(public_id);
