#!/usr/bin/env python3
"""Turn the claude.ai version of the register (one HTML fragment) into the
stand-alone page served from Firebase Hosting (public/index.html).

Usage: python3 scripts/build-from-artifact.py <artifact.html> public/index.html

The Firebase version adds three roles (parish priest, clerk, family), a Users panel,
family-portal access on each family page, and keeps files in the database.
The extra screen code lives in scripts/firebase-additions.js.
"""
import os
import sys

src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding="utf-8").read()
additions = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "firebase-additions.js"), encoding="utf-8").read()

def rep(a, b):
    global s
    if s.count(a) != 1:
        raise SystemExit(f"Expected exactly one match for: {a[:80]!r} (found {s.count(a)})")
    s = s.replace(a, b)

# Firebase SDK, settings, the family portal and the adapter load before the register's own scripts.
rep('<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>',
    '''<script src="vendor/firebase-app-compat.js"></script>
<script src="vendor/firebase-auth-compat.js"></script>
<script src="vendor/firebase-firestore-compat.js"></script>
<script src="firebase-config.js"></script>
<script src="family.js"></script>
<script src="adapter.js"></script>
<script src="vendor/qrcode.min.js"></script>''')
rep('<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>', '<script src="vendor/jspdf.umd.min.js"></script>')

# Wording that referred to claude.ai.
rep('S.error = "Sign in to claude.ai with an account this register is shared with (as Contributor or Editor) to open the records.";',
    'S.error = "Your account doesn\'t have access to the register. Ask the parish office to invite you under Church setup → Users.";')
rep('<p class="muted" style="margin:0;font-size:.8rem">An approver also needs <b>Editor</b> access in the Share menu. People appear in search once the register is shared with them.</p>',
    '<p class="muted" style="margin:0;font-size:.8rem">Only a <b>Parish priest (Admin)</b> can be an approver. People appear in search once they have signed in at least once.</p>')
rep('<thead><tr><th>Access (Share menu)</th><th>Role here</th><th>Can do</th></tr></thead>',
    '<thead><tr><th>Role (Users)</th><th>Shown as</th><th>Can do</th></tr></thead>')
rep('<tr><td>Owner, Editor</td><td><span class="chip good">Admin</span></td><td>Everything: enroll families, record offerings, upload photos, <b>edit and delete any record</b>, change church details</td></tr>',
    '<tr><td>Parish priest</td><td><span class="chip good">Parish priest</span></td><td>Everything, and the <b>final approver</b>: approves new families, deaths, families leaving and certificates; cancels receipts; changes card numbers; deletes; manages users and church details</td></tr>')
rep('<tr><td>Contributor</td><td><span class="chip off">Staff</span></td><td>View records, enroll new families, record offerings, request a family leaving. Cannot edit anything, and cannot see salaries, Aadhaar numbers or transfer documents.</td></tr>',
    '<tr><td>Clerk</td><td><span class="chip off">Clerk</span></td><td>Sees and <b>edits</b> all family records, adds members, records offerings, manages groups and Anbiyam leaders, gives families portal access. Starts new family cards and certificate requests, which the priest approves. Cannot approve, delete families or remove members.</td></tr>')
rep('<tr><td>Viewer, Commenter</td><td><span class="chip off">No access</span></td><td>Cannot see any records (keeps salaries and birth dates private)</td></tr>',
    '<tr><td>Family</td><td><span class="chip off">Family portal</span></td><td>Sees only their own family card, members, monthly offerings and receipts. Cannot see any other family.</td></tr>')
rep('<p class="muted" style="margin:0">To make someone an admin, open <b>Share</b> and set them to <b>Editor</b>. Give office staff <b>Contributor</b>.</p>',
    '<p class="muted" style="margin:0">Invite the clerk under <b>Users</b> above, and families from their family page.</p>')

# Roles: the parish priest (admin) approves; the clerk edits but never approves.
rep("""$("#role").innerHTML = S.isAdmin ? '<span class="chip good">Admin</span>' : S.canWrite ? '<span class="chip off">Staff</span>' : '<span class="chip off">View only</span>';""",
    """$("#role").innerHTML = isClerk() ? '<span class="chip off">Clerk</span>' : S.isAdmin ? '<span class="chip good">Parish priest</span>' : '<span class="chip off">View only</span>';""")
rep('const isApprover = () => S.isAdmin && (', 'const isApprover = () => S.isAdmin && !isClerk() && (')
rep('  if (!S.isAdmin && ADMIN_ACTS.includes(act)) { toast("Only admins can edit or delete records"); return; }',
    '  if (!S.isAdmin && ADMIN_ACTS.includes(act)) { toast("Only admins can edit or delete records"); return; }\n'
    '  if (isClerk() && PRIEST_ACTS.includes(act)) { toast("Only the parish priest can do this"); return; }')
rep('  if (e.target.id==="form-settings") {',
    '  if (e.target.id==="form-settings" && isClerk()) { e.preventDefault(); toast("Only the parish priest can change the church details"); return; }\n'
    '  if (e.target.id==="form-settings") {')
rep('  if (e.target.id==="form-zones") { e.preventDefault();',
    '  if (e.target.id==="form-zones" && isClerk()) { e.preventDefault(); toast("Only the parish priest can change the Anbiyam list"); return; }\n'
    '  if (e.target.id==="form-zones") { e.preventDefault();')
rep('  const btn = $("#ff-save"); btn.disabled = true;\n  try {\n    if (S.editing) {',
    '  if (S.editing && isClerk() && wantCode!==S.editing) return err("Only the parish priest can change a family card number.");\n'
    '  if (S.editing && isClerk() && Object.keys(S.formOrig).some(id=>!members.some(m=>m.id===id))) return err("Only the parish priest can remove a member from a family. Change the member\'s status instead (e.g. Moved out).");\n'
    '  const btn = $("#ff-save"); btn.disabled = true;\n  try {\n    if (S.editing) {')
rep("    catch(x){ toast(`${file.name} couldn't be uploaded. Try again.`); }",
    "    catch(x){ toast(x?.code===\"too_large\" ? `${file.name} is too large. PDFs must be under 700 KB: take a photo of the page instead.` : `${file.name} couldn't be uploaded. Try again.`); }")

# Users panel in Church setup, and family-portal access on each family page.
rep('''  ${backupPanel()}
  ${importPanel()}''', '''  ${usersPanel()}
  ${backupPanel()}
  ${importPanel()}''')
rep('''  <div style="display:grid;gap:10px">
    <h3>Offering history</h3>''', '''  ${portalPanel(f)}
  <div style="display:grid;gap:10px">
    <h3>Offering history</h3>''')
rep('/* ---------- full backup ---------- */', additions + '/* ---------- full backup ---------- */')
rep('''  else if (act==="toggle-left")''', '''  else if (act==="user-remove") { try { await window.parishUsers.remove(id); toast("Access removed"); logChange("User access removed", null, [{f:"User", from:nameOf(id), to:""}]); } catch(x){ toast("Couldn't remove access"); } }
  else if (act==="portal-remove-user") { try { await window.parishUsers.remove(id); toast("Portal access removed"); } catch(x){ toast("Couldn't remove access"); } }
  else if (act==="invite-remove") { try { await window.parishUsers.removeInvite(id); toast("Invite cancelled"); } catch(x){ toast("Couldn't cancel the invite"); } }
  else if (act==="toggle-left")''')
rep('''  else if (act==="remove-member") {''', '''  else if (act==="remove-member" && isClerk() && S.formOrig[b.closest(".member-row")?.dataset.mid]) { toast("Only the parish priest can remove a member. Change their status instead (e.g. Moved out)."); }
  else if (act==="remove-member") {''')
rep('''  if (e.target.id==="form-tl") {''', '''  if (e.target.id==="form-invite") { await onInviteSubmit(e); return; }
  if (e.target.id==="form-portal") { await onPortalSubmit(e); return; }
  if (e.target.id==="form-tl") {''')
rep('''  if (e.target.id==="ff-join") syncJoin();''', '''  if (e.target.id==="ff-join") syncJoin();
  if (e.target.dataset?.userRole) onRoleChange(e.target);''')

head = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>
</head>
<body>
'''
open(dst, "w", encoding="utf-8").write(head + s + "\n</body>\n</html>\n")
print("built", dst)
