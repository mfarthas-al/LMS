-- Subjects no longer have a typed title: the name is built from subject, level, exam year and
-- medium, e.g. "ICT · O/L 2027 · Sinhala" (same rule as subjectName in @lms/shared).
-- Courses missing any of the four keep their old title until they are edited.
UPDATE "Course"
SET "title" =
  trim("subject")
  || ' · '
  || CASE "level" WHEN 'OL' THEN 'O/L' ELSE 'A/L' END
  || COALESCE(' ' || NULLIF(trim(regexp_replace("grade", '^\s*(O/L|A/L)\s*', '', 'i')), ''), '')
  || ' · '
  || initcap("medium")
WHERE "subject" IS NOT NULL AND trim("subject") <> ''
  AND "level" IN ('OL', 'AL')
  AND "grade" IS NOT NULL AND trim("grade") <> ''
  AND "medium" IS NOT NULL;
