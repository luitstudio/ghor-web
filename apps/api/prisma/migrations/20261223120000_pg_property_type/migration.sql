-- Paying guest (PG) as a property type, plus optional PG details (2026-12-23).
-- Purely additive: a new enum value, two new enums and four nullable columns. Existing
-- room and flat rows are untouched; nothing is backfilled.

-- AlterEnum
ALTER TYPE "property_type" ADD VALUE 'pg';

-- CreateEnum
CREATE TYPE "pg_sharing" AS ENUM ('single', 'double', 'triple');

-- CreateEnum
CREATE TYPE "bathroom_type" AS ENUM ('attached', 'shared');

-- AlterTable
ALTER TABLE "listings" ADD COLUMN     "pg_bathroom" "bathroom_type",
ADD COLUMN     "pg_beds_available" INTEGER,
ADD COLUMN     "pg_food_included" BOOLEAN,
ADD COLUMN     "pg_sharing" "pg_sharing";
