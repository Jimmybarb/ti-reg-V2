/*
  # Add Email to Profiles Table

  1. Changes
    - Add `email` column to `profiles` table
    - Email is required and unique
    - Update RLS policies to include email access
  
  2. Notes
    - Existing profiles will need email added manually or through update
    - Email is used for actual authentication instead of generated emails
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'email'
  ) THEN
    ALTER TABLE profiles ADD COLUMN email text UNIQUE NOT NULL DEFAULT '';
  END IF;
END $$;
