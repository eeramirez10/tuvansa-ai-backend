CREATE TYPE "ExtractionJobPurpose" AS ENUM ('quote_request', 'quoted_excel');

ALTER TABLE "extraction_jobs"
ADD COLUMN "purpose" "ExtractionJobPurpose" NOT NULL DEFAULT 'quote_request';
