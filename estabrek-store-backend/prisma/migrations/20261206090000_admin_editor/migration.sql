-- The page editor as each team member keeps it: its «أساسي» or «كل الخيارات», and whether its first-time card
-- («شو بدك تعمل اليوم؟») was seen. On the account, so it follows them to every device. Empty = never chosen.
ALTER TABLE "AdminUser" ADD COLUMN "editor" JSONB;
