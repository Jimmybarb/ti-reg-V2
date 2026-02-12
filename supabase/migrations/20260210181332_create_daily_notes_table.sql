/*
  # Create daily notes table

  1. New Tables
    - `daily_notes`
      - `id` (uuid, primary key)
      - `date` (date, unique) - The date for this note
      - `network_number` (text) - Network number for the day
      - `note_text` (text) - Additional text/note for the day
      - `created_at` (timestamptz) - When the note was created
      - `updated_at` (timestamptz) - When the note was last updated
  
  2. Security
    - Enable RLS on `daily_notes` table
    - Add policy for users to read all daily notes
    - Add policy for users to insert daily notes
    - Add policy for users to update daily notes
    - Add policy for users to delete daily notes
  
  3. Indexes
    - Add unique index on date for fast lookups
*/

CREATE TABLE IF NOT EXISTS daily_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date UNIQUE NOT NULL,
  network_number text DEFAULT '',
  note_text text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE daily_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations on daily_notes"
  ON daily_notes
  FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_daily_notes_date ON daily_notes(date);