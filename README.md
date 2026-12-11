# Parish Family Register

The family register of **The Holy Eucharist Church**: families and members, sacraments, monthly offerings with receipts, approvals, certificates, parish groups, celebrations, remembrance and reports.

It runs on the parish's own **Google Firebase** project on the **free Spark plan**: no credit card, no monthly bill.

| Part | Firebase service (all free) |
|---|---|
| Website | Firebase Hosting, at `https://<project-id>.web.app` |
| Sign-in | Firebase Authentication (Google, or email + password) |
| Records, photos and documents | Cloud Firestore, Mumbai region (`asia-south1`) |
| Who can do what | `firestore.rules`, enforced by Google's servers |

## Who can do what

| Role | Who | Can do |
|---|---|---|
| **Parish priest (Admin)** | The parish priest (and the parish Google account) | Everything, and the **final approver**: approves new families, deaths, families leaving and certificates; cancels receipts; changes card numbers; deletes; manages users, approvers and church details |
| **Clerk** | Parish office | Almost everything except approving and deleting: sees and edits all families, adds members, records offerings, starts new family cards and certificate requests (they wait in the priest's **Approvals** queue), reports deaths, manages groups and Anbiyam leaders, gives families portal access. Cannot approve, cancel receipts, delete families or remove members |
| **Family** | Parishioners | Signs in and sees **only their own** family card, members, sacraments, monthly offering status and receipts (downloadable PDF), and can pay by UPI QR. Cannot see any other family |

The priest finds every request from the clerk in **Approvals**, with how long it has been waiting; a banner on his dashboard shows when something is pending. No emails are sent.

---

## Part A: put it online for free (about 1 hour)

Do every step while signed in to the **parish's own Google account** (for Holy Eucharist: officialholyeucharist@gmail.com). This account is always an admin.
The same code works for any parish: each parish gets its own Firebase project, and the steps below set its account, name, card prefix, UPI ID and Anbiyams.

### A1. Create the Firebase project
1. Open <https://console.firebase.google.com> → **Create a project**.
2. Name it, e.g. `holyeucharist-register`. Google Analytics: **off**. Create.
3. Stay on the free **Spark** plan. Do **not** upgrade; nothing here needs it.

### A2. Turn on the database and sign-in
In the project's left menu:
1. **Build → Firestore Database → Create database** → location **asia-south1 (Mumbai)** → **Start in production mode** → Create.
2. **Build → Authentication → Get started** → **Sign-in method** → enable **Google** and **Email/Password**.

(Photos and documents are kept in the database, so **Storage is not needed**.)

### A3. Get the web settings
1. Click the gear icon → **Project settings** → **General** → *Your apps* → the **Web `</>`** button.
2. Nickname `register` → **Register app** (leave *Hosting* unticked).
3. You'll see a `firebaseConfig` block with `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId` and `appId`. Keep this page open. These values are not secret.

### A4. Deploy from your browser (Google Cloud Shell, free)
1. Open <https://shell.cloud.google.com> (same Google account). A terminal opens at the bottom.
2. Copy the code:
   ```bash
   git clone https://github.com/Anand2904/parish-register.git && cd parish-register
   ```
3. Set the parish's Google account and name (use your own):
   ```bash
   node scripts/set-parish.mjs --owner parishoffice@gmail.com --name "St. Mary's Church"
   ```
4. Click **Open Editor**, open `parish-register/public/firebase-config.js`, and replace the `PASTE_…` values with the ones from A3. Save.
5. Back in the terminal, sign in to Firebase (follow the link it prints, then paste the code back):
   ```bash
   npx -y firebase-tools@13 login --no-localhost
   ```
6. Publish the website and the security rules (use your project ID):
   ```bash
   npx -y firebase-tools@13 deploy --project holyeucharist-register --only hosting,firestore:rules,firestore:indexes
   ```
7. When it prints **Deploy complete**, the register is live at `https://holyeucharist-register.web.app`.

### A5. First sign-in and setup
1. Open the website → **Sign in with Google** as the parish account. You are the first **Parish priest (Admin)**.
2. **Church setup → Church details**: church name, **family card prefix** (e.g. `SMC` gives SMC-0001; set it before enrolling the first family, after which it locks), address, diocese, priest's name, and the parish's own **UPI ID** and account name (used in every QR code, WhatsApp message and the family portal). Save.
3. **Church setup → Anbiyams**: replace the list with this parish's Anbiyams (wards), one per line. Save.
4. **Church setup → Users**:
   - Invite the parish priest's own email as **Parish priest (Admin)**.
   - Invite the clerk's email as **Clerk**.
5. **Church setup → Approvers**: add the parish priest. From now on only he approves.
6. Each person opens the website and signs in with that same email (Google, or **Create password (first time)**).

### A6. Give families access
On any family's page → **Family portal access** → type a family member's email → **Give access**.
They open the same website, sign in with that email, and see only their own family. Priest or clerk can remove access there at any time.

### A7. Updating later
When the code changes, open Cloud Shell again:
```bash
cd parish-register && git pull
```
```bash
npx -y firebase-tools@13 deploy --project holyeucharist-register --only hosting,firestore:rules,firestore:indexes
```
(Before `git pull`, save a copy of `public/firebase-config.js` and `firestore.rules`; if git reports a conflict, run `git checkout -- .`, pull, then run `set-parish.mjs` again and paste the web settings back.)

### A8. Optional: your own web address
Free on Firebase if the parish already owns a domain (e.g. `holyeucharistchurch.org`); otherwise a domain costs about ₹800–1,200 a year.
**Hosting → Add custom domain** → `register.holyeucharistchurch.org` → add the DNS records it shows at your domain registrar. HTTPS is set up automatically. Then **Authentication → Settings → Authorized domains** → check the address is listed.

---

## What the free plan allows

| Free allowance (Spark) | Enough for |
|---|---|
| 1 GB of records, photos and documents | Thousands of families with photos (a passport photo is about 25 KB) |
| 50,000 record reads a day | A few hundred families with daily use by the office; families' portal visits read only their own card |
| 20,000 record writes a day | Far more than a parish office enters |
| 10 GB website hosting, 360 MB a day transfer | Easily |

- Photos are shrunk automatically. **PDFs must be under 700 KB**: for a larger letter, upload a photo of the page instead.
- If a daily limit is ever reached, the register pauses until the reset (about 1:30 pm India time). Nothing is charged on the Spark plan.
- **Automatic daily backups need a paid plan**, so take a backup every month: **Church setup → Download full backup**, and save the file in the parish Google Drive. The dashboard reminds you when a backup is due.

---

## Part B: moving the data from claude.ai (on the go-live day)

1. In the claude.ai register: **Church setup → Download full backup**. Save it as `backup/parish-register-backup.json`.
2. Photos and documents: ask Claude to export them into an `assets/` folder (one file per id).
3. Create a key for the copy: Google Cloud console → **IAM & Admin → Service accounts** → create `migration` with role **Firebase Admin** → **Keys → Add key → JSON** (keep it private; delete the key after the move).
4. In Cloud Shell, upload the backup, the `assets/` folder and the key (⋮ menu → **Upload**), then:
   ```bash
   npm install
   ```
   ```bash
   GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/migrate.mjs --project holyeucharist-register --backup backup/parish-register-backup.json --assets assets/ --dry-run
   ```
   Run it again without `--dry-run`. The script refuses to run if the project already has families, skips files over 700 KB (it lists them), and ends by comparing family counts and offering totals (**MATCH** / **MISMATCH**).
5. Invite users and approvers as in A5, and give families access as in A6.
6. Keep the claude.ai register read-only for one month, then retire it.

---

## Part C: everyday running

| When | What | Who |
|---|---|---|
| Daily | Check **Approvals** | Parish priest |
| Monthly | **Church setup → Download full backup** → save in the parish Google Drive | Priest or clerk |
| Quarterly | **Church setup → Users**: remove anyone who has left | Parish priest |

---

## Optional: automatic deploys from GitHub

`.github/workflows/deploy.yml` deploys on every push to `main` (test project) or by hand (**Actions → Deploy register → Run workflow**, test or live). It needs, per GitHub environment (`test`, `live`): the secret `FIREBASE_SERVICE_ACCOUNT` (a JSON key with roles **Firebase Admin**, **Service Account User**, **API Keys Viewer**) and the variables `FIREBASE_PROJECT_ID` and `FIREBASE_WEB_CONFIG` (the A3 settings as JSON). Add **Required reviewers** to `live`.

---

## For the developer

```
public/index.html          the register (built from the claude.ai version)
public/adapter.js          connects the register to Firebase (database, sign-in, files, downloads) and routes roles
public/family.js           the family portal (English / Tamil)
public/firebase-config.js  project settings
public/vendor/             bundled libraries (Firebase SDK, jsPDF, QRCode.js); no outside CDNs
firestore.rules            access rules for all three roles
scripts/build-from-artifact.py + firebase-additions.js   rebuild public/index.html from the claude.ai version
scripts/migrate.mjs        copies a claude.ai backup into Firebase
scripts/set-parish.mjs     sets the parish account email and name before the first deploy
tests/                     rule tests and an end-to-end browser test (Firebase emulators)
```

Run locally (needs Node.js 20 and Java):
```bash
npm install
```
```bash
npm run test:rules
```
```bash
npm run test:e2e
```
On `localhost` the site talks to the local emulators, never to the real project.

**Known limits**
- A family account can read its own family record, including Aadhaar numbers and the primary member's salary (they are not shown in the portal). Moving them to an office-only record is a possible next change.
- Photos and documents are opened by long random ids that appear only on their own family card.
- The clerk can't remove members; the rules check that a family's member list never gets shorter when a clerk saves it.
- Names typed in Tamil script don't print in PDFs yet (English names print correctly).
