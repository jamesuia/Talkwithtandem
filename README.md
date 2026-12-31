# Tandem

A monthly conversation for two. This repository runs independently of ChatGPT. It contains the Twilight interface, the interlocking rings, Guided and List views, three session lengths, optional on-device voice notes, monthly history and a plan for the month ahead.

**Start with a guest deployment.** Then connect Supabase to enable personal accounts and partner sharing. This repository contains no previous check-ins, account credentials or domain settings.

## 1. Upload to GitHub

1. Unzip the download on your computer. Open the extracted folder.
2. In your GitHub repository, choose **Add file → Upload files**. Drag in the contents, including the folders. If the repository already contains work, upload on a new branch and review conflicts before merging.
3. Check the repository root. You should see `package.json`, `package-lock.json`, `build.mjs`, `client.mjs`, `serve.mjs`, `vercel.json`, `public/`, `tests/`, `supabase/` and this README. Commit the files. A nested folder or a ZIP alone will not deploy as the project root.
4. GitHub Desktop is an alternative if your file picker skips dotfiles. The hidden `.github/workflows/check.yml` adds automated checks. The app runs without it. Keep `.gitignore` if you plan to edit locally. Never commit `.env.local`, downloaded histories or secrets.

## 2. Deploy the guest version

1. Open [Vercel's project importer](https://vercel.com/new). Choose the team that owns **talkwithtandem.com** and import your GitHub repository.
2. Use the repository root, framework **Other** and Node.js 24.x. The included `vercel.json` sets the install command, build command and output directory. If you have dashboard overrides, match the values below.
3. Deploy without environment variables for the first test. Open your generated Vercel URL. Look for **Guest · This tab only** beneath the rings.

| Setting | Value |
| --- | --- |
| Install command | `npm ci --include=dev` |
| Build command | `npm run build` |
| Output directory | `dist` |

Guest names, check-ins and notes live in page memory. They clear on reload or leaving the page. Sign in before a check-in you want to keep. Guest data does not migrate to an account. You can download a guest export before signing in.

## 3. Enable email accounts

Use a **new, empty** [Supabase project](https://supabase.com/dashboard). The browser app uses Supabase Auth and the PostgreSQL Data API. It needs no custom API server.

1. In SQL Editor, open a new query. Copy the **entire** contents of [supabase/setup.sql](supabase/setup.sql), paste and run once as the project owner. The transaction creates a private schema and one authenticated RPC. Do not expose the `tandem_private` schema through the Data API. Keep the public schema available to the Data API.
2. Under Authentication, enable email signups and email verification. Set the Site URL to the address where you are testing, then switch it to `https://talkwithtandem.com` when your domain is ready.
3. In the Authentication email templates, update **both Confirm signup and Magic link** to include the code. Use the subject “Your Tandem sign-in code” and this body for both.

```html
<h2>Welcome to Tandem</h2>
<p>Enter this code in the tab where you started signing in.</p>
<p style="font-size:26px;letter-spacing:4px">{{ .Token }}</p>
<p>If you did not request this code, ignore this message.</p>
```

4. For users outside your Supabase project team, configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp). Verify the sender with your chosen email provider and add only the DNS records they supply. Keep SMTP credentials in Supabase. Check sending limits and test delivery to both partners before inviting anyone else.
5. Under **Connect** or **Project Settings → API Keys**, find your project URL and publishable key. In Vercel **Project Settings → Environment Variables**, add the two values below for Production. Rebuild with a new deployment after changing them.

| Vercel variable | Expected value |
| --- | --- |
| `SUPABASE_URL` | `https://YOUR-PROJECT-REF.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | A public key beginning with `sb_publishable_` |

These values become visible in the browser bundle. **Never use a secret key, service role key or database password.** The build checks the key format. Both variables empty enables guest-only mode. Set both or neither. Leave Preview deployments guest-only or use a separate test database.

## 4. Test two accounts

1. On the configured deployment, click **Sign in or create account**. Enter an email and type the code in the same tab. The first login creates a profile prompt. Enter both first names. Accounts use tab session storage. Sign out on a shared device.
2. In **Personal history**, save a harmless practice entry. Open **Menu → Account & partner → Invite your partner**. Enter your partner’s sign-in email. Copy the code and share it privately. Tandem does not send the invitation automatically.
3. In a separate browser profile, sign in with the invited email. Select **Join with a code** in the profile prompt or in Account. The code is single-use, email-bound and valid for 24 hours. Creating a new code cancels the old one.
4. The recipient enters the shared space. The inviter reopens Account and chooses **Switch to shared history**. Confirm both screens say **Shared history**. Each new login defaults to personal history. The shared space begins with the inviter’s two display names and no previous notes.
5. Save a test plan from one account and reopen History in the other. Reopen History to refresh changes. There is no simultaneous live editing. Confirm that the private test entry is absent from the shared calendar.
6. Under **Manage data**, check JSON export and deletion. Both partners can change or delete shared entries. Ending sharing deletes the shared history for both people after typed confirmation. Export first if either of you wants a copy. Personal histories remain separate.
7. Verify the microphone only starts after consent. Try a short, non-sensitive phrase in Guided, change question, pause and review. Compare the notes with what was said. Confirm that a break, opening a dialog and switching tabs pause listening. Test microphone denial and typed notes as well.

## 5. Connect talkwithtandem.com

After the checks above, go to the Vercel project’s **Settings → Domains → Add Existing**. Add `talkwithtandem.com`. Optionally add `www.talkwithtandem.com` and redirect it to the root domain. Use the records shown by Vercel if prompted. Preserve existing email records. Verify HTTPS and sign in again on the final domain. See [Vercel domain setup](https://vercel.com/docs/domains/working-with-domains/add-a-domain).

## Voice notes and AI summary beta

The microphone and AI summaries are for approved accounts. Everyone else can request access from the microphone button or type notes.

1. In Supabase **SQL Editor**, run [supabase/beta.sql](supabase/beta.sql) once, after `setup.sql`.
2. To review requests, open **Table Editor**, switch the schema to `tandem_private` and open `beta_requests`. Set `approved` to true to let someone in, or false to remove them. It applies the next time they load Tandem. They must sign in with the approved email. Tandem does not notify them.
3. In Vercel **Environment Variables** (Production), add the values below and redeploy. Never put them in GitHub.

| Vercel variable | Value |
| --- | --- |
| `ANTHROPIC_API_KEY` | A Claude API key. Mark it Sensitive. Set a spending limit in the Claude Console. |
| `BETA_EMAILS` | Optional. Your own sign-in emails, separated by commas, which always have access |

`api/summarize.mjs` checks access on the server for every summary. There is no per-account usage limit. Add one before opening this to everyone.

## Privacy policy, consent and account deletion

1. In Supabase **SQL Editor**, run [supabase/privacy.sql](supabase/privacy.sql) once, after `setup.sql`. It adds the one-time consent step and **Delete my account**.
2. In Vercel **Environment Variables**, add `CONTACT_EMAIL`, the address people can write to about their information. Optionally add `OPERATOR_NAME`. Both appear publicly on the privacy page. Redeploy after changing them.
3. The policy is `public/privacy.html`. Update it whenever the app stores something new or adds a service. After an important change, raise `current_version` in the `tandem_consent` function to ask everyone again.

## How check-ins work

- Choose Quick, Monthly or Deep. Guided uses one question at a time. List shows all questions. The optional timer starts only with play. Keyboard shortcuts include left and right arrows, F for focus and B for a break.
- With both partners’ consent, the microphone uses on-device English speech recognition where supported. Safari has no on-device guarantee, so it uses Apple’s speech recognition after both partners accept that audio may be sent to Apple. It may require an English language pack. Typed notes work without a microphone. Short excerpts are selected locally. Optional browser AI can summarize longer passages when supported. No external AI credentials are needed for these.
- The month-ahead section extracts possible actions from draft wording. Assign a suggestion to Together or a partner and edit it. Tandem never identifies a speaker from their voice. At the next monthly check-in, the previous month’s plan can be opened under Needs & support if you saved a check-in last month.
- Only approved text, completion markers, names and the account and sharing information needed for these features are retained in the database. You can record a month without notes. Timers and temporary speech results are not saved. Each history has one entry per calendar month. Additional notes for the same month append to the existing entry.
- Voice support depends on browser, device, language pack and microphone permission. Use a current desktop browser with on-device Web Speech support over HTTPS or localhost. If the browser cannot process speech locally, the app offers typing. Safari is the only browser that may transcribe in the cloud. The optional AI summary beta sends recognised text, never audio, to Anthropic.

## Local development

Install Node.js 24, then run the following from the project root.

```sh
npm ci --include=dev
npm test
npm run dev
```

Open [localhost on port 4173](http://127.0.0.1:4173). Restart the command after edits. To test email accounts locally, copy `.env.example` to `.env.local` and fill in the two public values for a test project. Run `npm run build` for the deployable folder. The build copies the assets and bundles the official Supabase client using esbuild. The app uses plain HTML, CSS and JavaScript.

| File | Purpose |
| --- | --- |
| `public/conversation.js` | Questions, prompts and session lengths |
| `public/index.html`, `public/art.js`, `public/*.css` | Page structure, animated rings and responsive styling |
| `public/app.js`, `public/session.js` | Navigation, focus, timer and closing screen |
| `public/listening.js`, `public/notes.js` | On-device recognition, excerpts, review and edits |
| `public/account.js`, `public/together.js` | Sign-in, pairing, names and month-ahead plans |
| `public/keepsake.js` | Monthly keepsake art and the picture of the year. Drawn from the month and history ID, with nothing extra stored |
| `public/calendar.js` | Completion calendar and history |
| `supabase/setup.sql` | Database schema, grants and access checks |
| `tests/` | Local tests with a PostgreSQL-compatible PGlite database, simulated identities and synthetic speech events |

## Before opening access beyond your test group

This is a working implementation for a private beta. Review the access rules with real test accounts, configure signup abuse protections, set retention and deletion procedures, and add your operator contact and privacy information. Check the name and branding before commercial launch. Treat exported JSON as sensitive.

- Supabase stores readable text. Database operators can access it. This is not end-to-end encryption. Hosting and email providers may maintain operational logs or backups. The app includes no advertising or third-party analytics.
- The app can clear personal data and delete a shared history. People can delete their own account, which also deletes any shared history for both partners. End sharing or resolve shared data retention with the couple before deleting an identity. Shared-space membership is limited to one partner per account. Removing a user directly in the database bypasses the normal separation flow.
- Keep a private development project for changes to the schema. Do not rerun the initial SQL on a live database. Use a versioned migration for subsequent changes. No ChatGPT Site database or private user data is included.

### Troubleshooting

| Symptom                | Check                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Guest only             | Set both Vercel variables for the correct environment and redeploy.                                                                  |
| Link instead of a code | Set `{{ .Token }}` in both email templates. See [Supabase email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless). |
| No email               | Verify custom SMTP, recipient eligibility, spam folder and Auth rate limits.                                                         |
| Sign-in fails in a private window | `api/relay.mjs` passes requests through your own site when a browser blocks Supabase. Check it deployed and both Supabase variables are set for Production. |
| Account help           | Confirm the SQL completed, email is verified, public RPC is available and both variables refer to the same Supabase project.         |
| No shared history      | Both partners must switch to the same shared history. Personal entries stay separate.                                                |
| Safari can’t listen | Turn on Siri or Dictation in device settings and allow the microphone and speech recognition for the site. |
| No microphone          | Check site and OS permissions, local speech support and English pack installation. Use typing if needed.                             |

DM Sans is bundled with its [SIL Open Font License](public/fonts/OFL.txt).
