ALTER TABLE accounts ADD COLUMN recovery_hash TEXT;
--> statement-breakpoint
CREATE TRIGGER invalidate_sessions_after_password_reset
AFTER UPDATE OF hash ON accounts
WHEN OLD.hash <> NEW.hash
BEGIN
  DELETE FROM sessions WHERE owner = 'acct:' || NEW.id;
END;
