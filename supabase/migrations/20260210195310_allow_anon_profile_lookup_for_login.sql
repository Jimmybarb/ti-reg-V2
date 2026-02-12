/*
  # Allow Anonymous Profile Lookup for Login
  
  1. Changes
    - Add policy to allow unauthenticated users to read profiles for login purposes
    - This enables the admin login flow to look up email by username before authentication
  
  2. Security
    - Only allows SELECT operations
    - Applied to anon role (unauthenticated users)
    - Read-only access for login flow
*/

-- Allow anonymous users to read profiles for login purposes
CREATE POLICY "Allow anon to read profiles for login"
  ON profiles
  FOR SELECT
  TO anon
  USING (true);