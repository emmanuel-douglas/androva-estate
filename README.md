# Androva Estate

Plain HTML, CSS and JavaScript on the existing Supabase project. No build step.

## Setup
1. Edit `config.js`: add the Project URL and publishable (anon) key. Never a secret or service_role key.
2. Upload all files to the root of the GitHub repository.
3. Cloudflare dashboard: Workers & Pages, create a Pages project, connect the repository.
   Framework preset: None. Build command: empty. Output directory: `/`.
4. Supabase, Authentication, URL Configuration: set Site URL to your Cloudflare address and add it to Redirect URLs.
5. For number codes, the "Confirm signup" and "Reset password" email templates must include `{{ .Token }}`.

## Not working yet (needs database changes)
- Publishing: listings stay as drafts.
- Listing and post photo uploads.
- Comment replies.
- Other members' names and photos (shown as "Member xxxx").
- Reporting community posts and messages.
- Unread message markers.
- Automatic notifications.

## Not built yet
Profile photo upload, post images, offline browsing of listings, admin user management and property report review.

## The logo
`icon.svg`, `icon-192.png` and `icon-512.png` are temporary. Replace them with your chosen logo, keeping the same names.

## Troubleshooting
- "Finish setup": `config.js` still has the placeholders.
- Old version after an update: reload twice, or clear site data.
- Email code missing: check the template in step 5.

## Before launch, test
Register, verify, log in and out, reset password, edit profile, create and edit a draft, search, save, report, post, like, comment, follow, message between two accounts, notifications, both themes, install on Android, offline page, and that one account cannot see another's drafts or chats.
