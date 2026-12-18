# Curated

Letterboxd for albums, just for your friends. Log the LPs and EPs you play, rate them in half stars by sliding your thumb, write a line or two, and see what everyone else is listening to.

- **Friends feed:** everyone's latest logs, plus what's popular in the group this month
- **Search:** the full iTunes catalogue with cover art. Albums and EPs only; singles are left out
- **Album pages:** the group's average rating, the spread of scores, every friend's review, and Play on Spotify or Apple Music
- **Log sheet:** slide to rate, a heart for favourites, a relisten tag, and Today/Yesterday dates in one tap
- **Profiles:** top four, diary, loved albums, stats and a rating histogram
- **Up next:** a save-for-later list that clears itself when you log an album
- **Invite-only:** email sign-in with no passwords, and any member can invite a friend
- **Home-screen app:** add it from Safari's share menu and it opens full-screen like a native app

Stack: Next.js 15, Supabase (auth and Postgres with row-level security), Tailwind, deployed on Vercel.

---

## Set it up from your phone (about 15 minutes)

### 1. Supabase: the database

1. Go to **supabase.com** → **New project**. Call it `curated`, pick the London region, and save the database password somewhere safe.
2. When it's ready, open **SQL Editor** → **New query**.
3. Open [`supabase/schema.sql`](supabase/schema.sql) on GitHub, tap the copy button, paste it into the editor and tap **Run**.
4. Run this one line with **your** email:
   ```sql
   insert into public.allowed_emails (email) values ('you@example.com');
   ```
5. Go to **Authentication → Emails → Magic Link** and add this line to the template, so the email also contains a code. The code matters for the home-screen app, where tapping a link opens Safari instead:
   ```
   <p>Or enter this code: <strong>{{ .Token }}</strong></p>
   ```
6. Go to **Project Settings → API** and keep the **Project URL** and the **anon public** key handy for step 2.

### 2. Vercel: put it online

1. Go to **vercel.com** → **Add New → Project** → import `jackspurrier/curated`.
2. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`: the Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the anon key
3. Tap **Deploy**. You'll get a URL like `curated-xyz.vercel.app`.

### 3. Connect the two

In Supabase, go to **Authentication → URL Configuration**:
- **Site URL:** your Vercel URL
- **Redirect URLs:** add `https://YOUR-VERCEL-URL/**`

Open your Vercel URL, sign in with your email, and you're in. Use **Invite** in the top corner to add friends.

### 4. Optional: direct Spotify links

Without this step, **Play on Spotify** opens a Spotify search for the album, which is usually one tap from the album. To link straight to each album:

1. Go to **developer.spotify.com/dashboard** → **Create app**. Use any name, set the redirect URI to your Vercel URL, and tick **Web API**.
2. Copy the **Client ID** and **Client secret** into Vercel as `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`, then redeploy.

This only looks up album links on the server. Friends never sign in with Spotify, so Spotify's 5-user limit for developer apps doesn't apply.

### Email limits

Supabase's built-in email sender only sends a few sign-in emails an hour. That's fine for a small group. If friends start missing emails, connect a free [Resend](https://resend.com) account under **Authentication → Emails → SMTP Settings**.

---

## Making changes

Open this repo in Claude Code from the Claude app and describe what you want, for example "add album-of-the-week". Vercel redeploys every time a change is pushed to `main`.
