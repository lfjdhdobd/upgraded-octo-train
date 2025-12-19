# 🚀 Supabase Integration - COMPLETE STEP-BY-STEP GUIDE

## Complete Implementation Guide for HSE Incidents Reporting App

---

## 📋 TABLE OF CONTENTS

1. [Phase 1: Create Supabase Account & Project](#phase-1-create-supabase-account--project)
2. [Phase 2: Get Your API Credentials](#phase-2-get-your-api-credentials)
3. [Phase 3: Configure Your Local Project](#phase-3-configure-your-local-project)
4. [Phase 4: Create Database Tables](#phase-4-create-database-tables)
5. [Phase 5: Create Test Users with SQL](#phase-5-create-test-users-with-sql)
6. [Phase 6: Test Your Integration](#phase-6-test-your-integration)
7. [Phase 7: Next Steps](#phase-7-next-steps)

---

# PHASE 1: Create Supabase Account & Project

## Step 1.1: Sign Up for Supabase

1. Go to **[https://app.supabase.com](https://app.supabase.com)**
2. Click **"Sign up"** button
3. Choose one of these options:
   - Email & Password (enter your email and create a password)
   - GitHub (click "Continue with GitHub")
   - Google (click "Continue with Google")
4. Follow the verification process (check your email if using email signup)

## Step 1.2: Create a New Project

1. After signing up, click **"New Project"** or **"+"** button
2. Fill in these details:
   - **Organization:** Create or select one
   - **Project Name:** `HSE Incidents App` (or your preferred name)
   - **Database Password:** Create a strong password and **SAVE IT** (you'll need it)
   - **Region:** Select the closest to your location (Europe, Asia, USA, etc.)
   - **Pricing Plan:** Select **"Free"** to start
3. Click **"Create new project"**
4. Wait 2-3 minutes for the project to initialize (you'll see a loading screen)

**✅ Once complete, you'll see your project dashboard**

---

# PHASE 2: Get Your API Credentials

## Step 2.1: Navigate to API Settings

1. In your Supabase dashboard, click **"Settings"** (bottom-left corner or gear icon)
2. In the left sidebar, click **"API"**
3. You'll see several keys on this page

## Step 2.2: Copy Your Credentials

Find and copy these **two values**:

### Value 1: Project URL
- Look for label: **"Project URL"** or **"API URL"**
- Example: `https://abcdefghijklmnop.supabase.co`
- **Copy and save it** ✓

### Value 2: Anon Key (Anonymous Public Key)
- Look for label: **"Anon Key"** or **"Anonymous Key"**
- Example: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` (very long string)
- **Copy and save it** ✓

⚠️ **IMPORTANT:** Keep these credentials SECRET! Never commit them to GitHub!

---

# PHASE 3: Configure Your Local Project

## Step 3.1: Update Your `.env.local` File

1. In your project folder, find the file **`.env.local`** (in the root directory)
2. Open it with a text editor
3. Replace the content with your actual credentials:

```
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-very-long-anon-key-here
```

**ACTUAL EXAMPLE:**
```
VITE_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2FiY2RlZmdoaWprbG1ub3Auc3VwYWJhc2UuY28iLCJhdWQiOiJhdXRoZW50aWNhdGVkIn0.abcd1234...
```

4. **Save the file**

## Step 3.2: Restart Your Development Server

Open your terminal and run:

```bash
npm run dev
```

The server will restart and load your new credentials.

---

# PHASE 4: Create Database Tables

## Step 4.1: Open SQL Editor in Supabase

1. Go back to your Supabase dashboard
2. In the left sidebar, click **"SQL Editor"**
3. Click **"+ New Query"** (top right)
4. A new SQL editor window opens

## Step 4.2: Copy and Paste the Database Schema

Copy the **entire** SQL code below and paste it into the SQL editor:

```sql
-- Users table for storing HSE app user data
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  role TEXT NOT NULL CHECK (role IN ('chief_moderator', 'safety_officer', 'supervisor', 'employee')),
  department TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Incidents table for storing incident reports
CREATE TABLE IF NOT EXISTS incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  incident_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  location TEXT,
  reported_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  assigned_to UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Risk assessments table
CREATE TABLE IF NOT EXISTS risk_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  area_name TEXT NOT NULL,
  risk_level TEXT NOT NULL CHECK (risk_level IN ('low', 'medium', 'high')),
  description TEXT,
  mitigation_steps TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'mitigated', 'closed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Safety training table
CREATE TABLE IF NOT EXISTS safety_training (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  training_name TEXT NOT NULL,
  completion_date TIMESTAMP WITH TIME ZONE,
  expiry_date TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE safety_training ENABLE ROW LEVEL SECURITY;

-- RLS Policies for users table
CREATE POLICY "Users can view their own data" ON users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update their own data" ON users
  FOR UPDATE USING (auth.uid() = id);

-- RLS Policies for incidents table
CREATE POLICY "Users can view incidents they created or are assigned to" ON incidents
  FOR SELECT USING (auth.uid() = user_id OR auth.uid() = assigned_to OR EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('chief_moderator', 'safety_officer')
  ));

CREATE POLICY "Users can create incidents" ON incidents
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update incidents they own or are assigned to" ON incidents
  FOR UPDATE USING (auth.uid() = user_id OR auth.uid() = assigned_to OR EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('chief_moderator', 'safety_officer')
  ));

-- RLS Policies for risk assessments
CREATE POLICY "Users can view risk assessments" ON risk_assessments
  FOR SELECT USING (true);

CREATE POLICY "Only authorized users can create risk assessments" ON risk_assessments
  FOR INSERT WITH CHECK (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('chief_moderator', 'safety_officer')
  ));

-- RLS Policies for safety training
CREATE POLICY "Users can view their own training records" ON safety_training
  FOR SELECT USING (auth.uid() = user_id OR EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('chief_moderator', 'safety_officer')
  ));

CREATE POLICY "Admins can manage training records" ON safety_training
  FOR ALL USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('chief_moderator', 'safety_officer')
  ));
```

## Step 4.3: Run the SQL

1. Click the blue **"Run"** button (bottom right of the SQL editor)
2. Wait for the confirmation message: **"Success"**
3. You'll see: "✅ Success" with a green checkmark

**✅ Tables are now created!**

---

# PHASE 5: Create Test Users with SQL

## Step 5.1: Create Users in Supabase Authentication

1. In Supabase dashboard, click **"Authentication"** (left sidebar)
2. Click the **"Users"** tab
3. Click **"Invite"** or **"Create new user"** button
4. Create these users (you need to do this 3 times):

### User 1: Chief Moderator

**Step 1:** Click "Invite" or "Create new user"

| Field | Value |
|-------|-------|
| Email | younes.hedrach@gmail.com |
| Password | Lamine11!! |
| (Don't tick "Auto send invite") | - |

Click **"Create user"**

### User 2: Safety Officer

| Field | Value |
|-------|-------|
| Email | safety@ocp.ma |
| Password | OCP123456 |

Click **"Create user"**

### User 3: Employee

| Field | Value |
|-------|-------|
| Email | employee@ocp.ma |
| Password | OCP123456 |

Click **"Create user"**

**✅ All 3 users are now created**

---

## Step 5.2: Add User Metadata Using SQL

Now we'll add roles and names to these users using SQL.

1. Go to **"SQL Editor"** again
2. Click **"+ New Query"**
3. Copy and paste **ALL** of this SQL code:

```sql
-- Add metadata for Chief Moderator
UPDATE auth.users 
SET raw_user_meta_data = jsonb_set(
  COALESCE(raw_user_meta_data, '{}'::jsonb), 
  '{full_name}', 
  '"Younes Hedrach"'::jsonb
)
WHERE email = 'younes.hedrach@gmail.com';

UPDATE auth.users 
SET raw_user_meta_data = jsonb_set(
  raw_user_meta_data, 
  '{role}', 
  '"chief_moderator"'::jsonb
)
WHERE email = 'younes.hedrach@gmail.com';

-- Add metadata for Safety Officer
UPDATE auth.users 
SET raw_user_meta_data = jsonb_set(
  COALESCE(raw_user_meta_data, '{}'::jsonb), 
  '{full_name}', 
  '"Safety Officer"'::jsonb
)
WHERE email = 'safety@ocp.ma';

UPDATE auth.users 
SET raw_user_meta_data = jsonb_set(
  raw_user_meta_data, 
  '{role}', 
  '"safety_officer"'::jsonb
)
WHERE email = 'safety@ocp.ma';

-- Add metadata for Employee
UPDATE auth.users 
SET raw_user_meta_data = jsonb_set(
  COALESCE(raw_user_meta_data, '{}'::jsonb), 
  '{full_name}', 
  '"Employee Name"'::jsonb
)
WHERE email = 'employee@ocp.ma';

UPDATE auth.users 
SET raw_user_meta_data = jsonb_set(
  raw_user_meta_data, 
  '{role}', 
  '"employee"'::jsonb
)
WHERE email = 'employee@ocp.ma';
```

4. Click **"Run"** button
5. Wait for **"Success"** message

**✅ User metadata is now set!**

---

# PHASE 6: Test Your Integration

## Test 1: Check if App Starts Without Errors

1. Make sure your dev server is running: `npm run dev`
2. Open your browser to **http://localhost:5173** (or the URL shown in terminal)
3. You should see your HSE application loading

## Test 2: Test Login

1. You should see a **login/signup page**
2. Try logging in with:
   - **Email:** `younes.hedrach@gmail.com`
   - **Password:** `Lamine11!!`
3. Click **"Login"** or **"Sign In"**
4. You should see the **dashboard** (if login succeeds)

**✅ If you see the dashboard, authentication is working!**

## Test 3: Test Creating an Incident

1. In the dashboard, find **"Incidents"** or **"Report Incident"** section
2. Click **"New Incident"** or **"Create Incident"**
3. Fill in the form:
   - Title: "Test Incident"
   - Description: "Testing Supabase integration"
   - Severity: "High"
   - etc.
4. Click **"Submit"** or **"Create"**

## Test 4: Verify Data in Supabase

1. Go back to Supabase dashboard
2. Click **"Table Editor"** (left sidebar)
3. Click **"incidents"** table
4. You should see your test incident in the table!

**✅ If you see your incident, the database is working!**

---

# PHASE 7: Next Steps

## Additional Setup (Optional but Recommended)

### Email Confirmation
1. Go to **Authentication > Email Templates**
2. Customize the confirmation email template

### Two-Factor Authentication
1. Go to **Authentication > Providers**
2. Look for 2FA options

### Backups
1. Go to **Settings > Backups**
2. Configure automatic backups

### Monitor Usage
1. Go to **Settings > Usage**
2. Track your API calls and database size

---

## 📝 Code Examples for Your Components

### Example 1: Use Authentication in a Component

```tsx
import { useAuth } from "./contexts/AuthContext";

export function MyComponent() {
  const { user, loading, signOut } = useAuth();

  if (loading) return <div>Loading...</div>;
  if (!user) return <div>Please login</div>;

  return (
    <div>
      <h1>Hello, {user.email}</h1>
      <button onClick={signOut}>Logout</button>
    </div>
  );
}
```

### Example 2: Save Data to Database

```tsx
import { useDatabase } from "./hooks/useDatabase";
import { useAuth } from "./contexts/AuthContext";

export function CreateIncident() {
  const { insert, loading } = useDatabase();
  const { user } = useAuth();

  const handleSubmit = async (formData: any) => {
    try {
      await insert("incidents", {
        user_id: user?.id,
        title: formData.title,
        description: formData.description,
        severity: formData.severity,
        location: formData.location,
        incident_type: formData.type,
      });
      alert("Incident created successfully!");
    } catch (error) {
      alert("Error: " + error);
    }
  };

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      handleSubmit(new FormData(e.currentTarget));
    }}>
      <input name="title" placeholder="Incident Title" required />
      <textarea name="description" placeholder="Description" required />
      <select name="severity" required>
        <option>low</option>
        <option>medium</option>
        <option>high</option>
        <option>critical</option>
      </select>
      <button type="submit" disabled={loading}>
        {loading ? "Creating..." : "Create Incident"}
      </button>
    </form>
  );
}
```

### Example 3: Fetch Data from Database

```tsx
import { useDatabase } from "./hooks/useDatabase";
import { useEffect, useState } from "react";

export function IncidentsList() {
  const { fetch, loading } = useDatabase();
  const [incidents, setIncidents] = useState([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const data = await fetch("incidents");
        setIncidents(data || []);
      } catch (error) {
        console.error("Error loading incidents:", error);
      }
    };

    loadData();
  }, []);

  if (loading) return <div>Loading...</div>;

  return (
    <ul>
      {incidents.map((incident) => (
        <li key={incident.id}>
          <h3>{incident.title}</h3>
          <p>{incident.description}</p>
          <span>Severity: {incident.severity}</span>
        </li>
      ))}
    </ul>
  );
}
```

---

## 🆘 Common Issues & Solutions

### Issue 1: "Missing Supabase credentials"
**Solution:**
- Make sure `.env.local` file exists in your project root
- Check the file has both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
- Restart your dev server after editing `.env.local`

### Issue 2: Can't login
**Solution:**
- Make sure you created the user in Supabase Authentication > Users
- Check the email and password are correct
- Try creating a new test account

### Issue 3: Data doesn't appear in database
**Solution:**
- Make sure you ran the SQL schema (Phase 4)
- Check Row Level Security policies (they might be blocking access)
- Check browser console for errors (F12 > Console)

### Issue 4: "Auth.uid() is not available"
**Solution:**
- Make sure you're logged in with a valid user
- Check that the user has proper authentication

---

## 📚 Files Created for You

These files were automatically created and configured:

| File | Purpose |
|------|---------|
| `src/lib/supabaseClient.ts` | Connects to Supabase |
| `src/contexts/AuthContext.tsx` | Handles user authentication |
| `src/hooks/useDatabase.ts` | Database operations (CRUD) |
| `.env.local` | Your API credentials |
| `src/App.tsx` | Updated to use Supabase |

---

## 🎉 You're Done!

Your Supabase integration is complete! You can now:
- ✅ Sign up and login users
- ✅ Store incidents in the database
- ✅ Manage user permissions with Row Level Security
- ✅ Track safety training and risk assessments
- ✅ Generate analytics from real data

**Next: Start integrating Supabase into your dashboard components!**
