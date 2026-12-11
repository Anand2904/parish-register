/* ---------- users and roles (Firebase version) ---------- */
// Parish priest = admin (the final approver). Clerk = edits records; approvals wait for the priest.
// Family = sees only their own family card through the family portal (family.js).
const ROLE_LABEL = {admin:"Parish priest (Admin)", clerk:"Clerk", family:"Family"};
const PRIEST_ACTS = ["del-family","ask-del-pay","del-pay","ask-del-samples","del-samples","imp-run","cert-ask-cancel","cert-cancel","appr-add","appr-add-me","appr-remove","user-remove"];
const isClerk = () => window.parishRole==="clerk";
function usersSub(){
  if (!S.usersSub && window.parishUsers) S.usersSub = window.parishUsers.subscribe((u, i)=>{ S.usersList = u; S.invitesList = i; if (["setup","family"].includes(S.view)) render(); });
}
function usersPanel(){
  if (!S.isAdmin || isClerk() || !window.parishUsers) return "";
  usersSub();
  const users = (S.usersList||[]).slice().sort((a,b)=>(a.role||"").localeCompare(b.role||"") || (a.name||"").localeCompare(b.name||""));
  const invites = (S.invitesList||[]).filter(i=>!users.some(u=>u.email===i.email));
  const owner = window.parishUsers.ownerEmail;
  const fam = id => { const f = famById(id); return f ? `${esc(f.code)} · ${esc(f.name)}` : esc(id||""); };
  const roleText = u => u.role==="family" ? `Family <span class="muted">(${fam(u.familyId)})</span>` : esc(ROLE_LABEL[u.role]||u.role||"");
  const pick = u => `<select data-user-role="${esc(u.id)}" style="width:auto"><option value="clerk"${u.role==="clerk"?" selected":""}>Clerk</option><option value="admin"${u.role==="admin"?" selected":""}>Parish priest (Admin)</option></select>`;
  return `<div class="panel" style="display:grid;gap:12px">
    <div class="section-head"><div><h3>Users</h3><div class="muted" style="font-size:.85rem">Invite the clerk (and any other priest) by email. They sign in at this website with that email, using Google or a password they create. Give families access from their family page, under <b>Family portal access</b>.</div></div></div>
    <form id="form-invite" class="fields" style="align-items:end" novalidate>
      <div class="field"><label for="inv-email">Email address</label><input id="inv-email" type="email" placeholder="name@gmail.com" autocomplete="off"></div>
      <div class="field"><label for="inv-role">Role</label><select id="inv-role"><option value="clerk">Clerk</option><option value="admin">Parish priest (Admin)</option></select></div>
      <div class="field"><button class="primary" type="submit">Invite</button></div>
    </form>
    <div class="tbl-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead><tbody>
      ${users.map(u=>`<tr><td>${esc(u.name||"")}${u.id===S.me?' <span class="chip off">You</span>':""}</td><td class="mono">${esc(u.email||"")}</td>
        <td>${u.email===owner||u.id===S.me||u.role==="family" ? roleText(u) : pick(u)}</td>
        <td class="r">${u.email===owner||u.id===S.me ? "" : `<button class="small danger" data-act="user-remove" data-id="${esc(u.id)}">Remove access</button>`}</td></tr>`).join("")}
      ${invites.map(i=>`<tr><td class="muted">Invited, not signed in yet</td><td class="mono">${esc(i.email)}</td><td>${roleText(i)}</td><td class="r"><button class="small danger" data-act="invite-remove" data-id="${esc(i.email)}">Cancel invite</button></td></tr>`).join("")}
    </tbody></table></div>
    <p class="muted" style="margin:0;font-size:.8rem">The parish priest is the final approver. Clerks can do almost everything else: edit records, add members, start new family cards and certificate requests (which wait in the priest's Approvals queue). Clerks cannot approve, delete families or remove members. Families see only their own card and offerings.</p>
  </div>`;
}
function portalPanel(f){
  if (!S.isAdmin || !window.parishUsers) return "";
  usersSub();
  const users = (S.usersList||[]).filter(u=>u.role==="family" && u.familyId===f.id);
  const invites = (S.invitesList||[]).filter(i=>i.role==="family" && i.familyId===f.id && !users.some(u=>u.email===i.email));
  return `<div class="panel" style="display:grid;gap:10px">
    <div><h3>Family portal access</h3><div class="muted" style="font-size:.85rem">Family members with access sign in at this website and see only this family's card, members, offerings and receipts.</div></div>
    ${users.length||invites.length ? `<div class="list">${users.map(u=>`<div><span class="grow"><span class="mono">${esc(u.email)}</span> <span class="chip good">Can sign in</span></span><button class="small danger" data-act="portal-remove-user" data-id="${esc(u.id)}">Remove</button></div>`).join("")}${invites.map(i=>`<div><span class="grow"><span class="mono">${esc(i.email)}</span> <span class="chip off">Invited, not signed in yet</span></span><button class="small danger" data-act="invite-remove" data-id="${esc(i.email)}">Cancel</button></div>`).join("")}</div>` : ""}
    <form id="form-portal" class="search" data-fid="${esc(f.id)}" novalidate><input id="portal-email" type="email" placeholder="Family member's email, e.g. name@gmail.com" autocomplete="off" aria-label="Family member's email"><button type="submit" class="small primary">Give access</button></form>
  </div>`;
}
const validEmail = em => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em);
async function onInviteSubmit(e){
  e.preventDefault(); const em = $("#inv-email").value.trim().toLowerCase(), r = $("#inv-role").value;
  if (!validEmail(em)) { toast("Enter a valid email address"); return; }
  if ((S.usersList||[]).some(u=>u.email===em)) { toast("This email already has access"); return; }
  try { await window.parishUsers.invite(em, r); logChange("User invited", null, [{f:em, from:"", to:ROLE_LABEL[r]}]); toast(`${em} invited`); $("#inv-email").value = ""; } catch(x){ toast("Couldn't send the invite"); }
}
async function onPortalSubmit(e){
  e.preventDefault(); const em = $("#portal-email").value.trim().toLowerCase(), fid = e.target.dataset.fid;
  if (!validEmail(em)) { toast("Enter a valid email address"); return; }
  if ((S.usersList||[]).some(u=>u.email===em)) { toast("This email already has an account in the register"); return; }
  try { await window.parishUsers.invite(em, "family", fid); logChange("Family portal access given", famById(fid), [{f:"Portal access", from:"", to:em}]); toast(`${em} can now sign in to see this family`); $("#portal-email").value = ""; } catch(x){ toast("Couldn't give access"); }
}
function onRoleChange(el){
  const uid = el.dataset.userRole, r = el.value;
  window.parishUsers.setRole(uid, r).then(()=>{ toast("Role updated"); logChange("User role changed", null, [{f:nameOf(uid), from:ROLE_LABEL[r==="admin"?"clerk":"admin"], to:ROLE_LABEL[r]}]); }).catch(()=>toast("Couldn't change the role"));
}

