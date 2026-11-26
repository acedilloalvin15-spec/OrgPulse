# OrgPulse: Publishing Guide (GitHub + Firebase)

Stack: GitHub stores the code, Firebase provides login and the database, and Firebase Hosting serves the website
(Vercel also works; see the optional note in step 3).
OrgPulse is built on Firebase, so use Firebase (not Supabase). Supabase would require rewriting the data layer.

## 0. Files in your project folder

    index.html      the landing page (what visitors see first)
    app.html        the OrgPulse portal (login and the app)
    sw.js           offline support (service worker)
    manifest.json   install-to-home-screen settings
    icon.svg        app icon
    firebase.json   tells Firebase where the rules are and sets the cache rules for Firebase Hosting
    vercel.json     (only if you host on Vercel instead) cache rules so updates reach phones
    firestore.rules security rules for the database
    .gitignore      files Git should ignore

## 1. Firebase

1. Go to console.firebase.google.com, click "Create a project", and name it (for example, orgpulse).
2. Authentication: open Build > Authentication > Get started. Under Sign-in method, enable
   Email/Password. Enable Google too if you want the Google button.
3. Firestore: open Build > Firestore Database > Create database. Choose Production mode and
   the location closest to your users.
4. Web config: open Project settings (gear icon) > Your apps > Add app > Web (</>).
   Register the app and copy the firebaseConfig object.
5. In app.html, replace this line:

       const FIREBASE_WEB_CONFIG = null;

   with your config, for example:

       const FIREBASE_WEB_CONFIG = {
         apiKey: "...",
         authDomain: "...",
         projectId: "...",
         storageBucket: "...",
         messagingSenderId: "...",
         appId: "..."
       };

   The web config is public by design. Security comes from the rules in step 8, not from hiding this.

6. Create your own account in the app (Create Account, role Member). Then copy your User UID from
   Authentication > Users.
7. Create the access list in Firestore (this decides who has officer and President powers).
   Click "Start collection" and build this path, alternating collections and documents:

       artifacts (collection) > orgpulse-default-app (document) > public (collection) > data (document) > settings (collection) > access (document)

   In the access document, add:
   - officerUids (array): paste every officer's UID as a string
   - presidentUids (array): the UID of every President (up to 4). Also list each President in officerUids.
   - adminUids (array): the UID of every web admin. Admins have full access (officer and President powers), so they do not need to be in officerUids or presidentUids.

   Only UIDs listed here get officer and President powers in the database.
   Keep this list short and up to date.

8. Deploy the security rules. Choose one option:
   - Easiest: Firestore > Rules > paste the contents of firestore.rules > Publish.
   - Or use the command line (see step 3 of the GitHub part for the folder):

         npm install -g firebase-tools
         firebase login
         firebase use --add        (pick your project)
         firebase deploy --only firestore:rules

   Test the rules in Firestore > Rules > Rules Playground before you rely on them.

9. Plan: Firestore's free tier may not cover about 1,000 active users, because each login reads the
   full roster and lists. Upgrade to the Blaze (pay-as-you-go) plan and set a budget alert in
   Google Cloud Billing (for example, $10/month). Check current pricing on Firebase's pricing page.

## 2. GitHub

1. Go to github.com > New repository. Name it orgpulse. Choose Private if you don't want the code public.
   Don't add a README.
2. Upload the files: click "uploading an existing file", drag in all files from step 0, and commit.
   Or, with Git installed, run in the project folder:

       git init
       git add .
       git commit -m "OrgPulse v1"
       git branch -M main
       git remote add origin https://github.com/YOUR-USER/orgpulse.git
       git push -u origin main

3. Never commit secret keys, service-account files, or .env files. The .gitignore already excludes .env.

## 3. Firebase Hosting (what the live app uses)

1. Install the tools once: `npm install -g firebase-tools`, then `firebase login`.
2. In the project folder run `firebase use --add` and pick your project.
3. Run `firebase deploy --only hosting,firestore:rules`. Your site appears at https://YOUR-PROJECT.web.app.
4. In Firebase, go to Authentication > Settings > Authorized domains. The `.web.app` and `.firebaseapp.com`
   domains are added automatically; add any custom domain you connect. Without this, sign-in can fail.
5. Open the link on a phone and test. Then use "Add to Home screen" to install it.

Optional: Vercel instead of Firebase Hosting. Sign up at vercel.com with GitHub, import the repository,
set Framework Preset to Other, leave build command and output directory empty, deploy, then add the Vercel
domain to Firebase Authorized domains. Keep a `vercel.json` with no-cache headers for `app.html`, `index.html` and `sw.js`.

## 4. Updating the app later

1. Edit the files on GitHub (or on your computer), then run `firebase deploy --only hosting` (or push, if Vercel is connected).
2. Change the cache name in sw.js (for example, orgpulse-v2 to orgpulse-v3) every time you ship a change,
   so phones pick up the new version.
   Also change `APP_BUILD` in app.html (search for it) to the same number, so Settings shows the right version.
3. Whenever `firestore.rules` changes, publish it too (`firebase deploy --only firestore:rules`). Admin features such as
   posting announcements fail with a "not saved" message if the published rules are older than the file.

## 5. Final checklist before sharing the link

- [ ] Sign in with email and password works on a phone
- [ ] Only the President sees "+ Post Announcement"
- [ ] A member can comment, reply, and report a comment
- [ ] Officers can remove a reported comment
- [ ] A direct message appears on the other person's phone
- [ ] Turn on airplane mode: the app opens, and a message sends after you reconnect
- [ ] Theme toggle works in Settings
- [ ] The Firebase authorized domain includes your live domain
- [ ] An admin (UID in adminUids) can post an announcement, add a member and edit a member
- [ ] Add Member and Edit Member: choosing Member hides Committee and Local Role Label; choosing an executive position shows them
- [ ] Open a popup and the login screen with the keyboard up: the fields and buttons stay visible
- [ ] The rules are published, and Rules Playground shows allowed and denied cases as expected
- [ ] The access document has the correct officerUids, presidentUids and adminUids

## 6. Known limits

- Officer powers in the database come only from the access list in step 1.7. The role shown in the app
  does not grant database power, so someone who forges a role in the app still can't change the database.
- Check-ins (attendance) are recorded by officers and admins only. Members cannot write them.
- Admins (adminUids) have full access: officer and President powers, and they are not blocked when their login is not yet linked to a member record.
- Admin sign-up uses an invite code stored in the database. Keep it empty and promote officers from the
  roster, or set it only for the first sign-up and then clear it.
- The rules were written carefully but not run in the Firebase emulator. Test them before launch.
- Profile photos are resized in the browser to 160 x 160 pixels and saved as small text inside each member's
  record (no Firebase Storage needed). Each photo adds roughly 6 to 10 KB to the roster that every login reads,
  so very large organizations may want to move photos to Firebase Storage later.
- Delete the old `index.html` (the app) from GitHub and upload the new files. The app now lives at `app.html`,
  and the landing page is `index.html`. The installed phone app opens `app.html` directly.
