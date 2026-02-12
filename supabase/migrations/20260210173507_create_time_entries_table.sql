/*
  # Time Registration System

  ## New Tables
  
  ### `time_entries`
  - `id` (uuid, primary key) - Unique identifier for each time entry
  - `date` (date, not null) - The date of the time entry
  - `time_type` (text, not null) - Type of time: 'norm', 'drive', or 'overtime'
  - `start_time` (timestamptz, not null) - When the timer started
  - `end_time` (timestamptz) - When the timer stopped (null if still running)
  - `duration_seconds` (integer, default 0) - Total duration in seconds
  - `notes` (text) - Optional notes for the entry
  - `created_at` (timestamptz, default now()) - Record creation timestamp
  - `updated_at` (timestamptz, default now()) - Record update timestamp

  ## Security
  - Enable RLS on `time_entries` table
  - Add policies for public access (authentication can be added later)
*/

CREATE TABLE IF NOT EXISTS time_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL DEFAULT CURRENT_DATE,
  time_type text NOT NULL CHECK (time_type IN ('norm', 'drive', 'overtime')),
  start_time timestamptz NOT NULL,
  end_time timestamptz,
  duration_seconds integer DEFAULT 0,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE time_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations for now"
  ON time_entries
  FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_time_entries_date ON time_entries(date DESC);
CREATE INDEX IF NOT EXISTS idx_time_entries_time_type ON time_entries(time_type);