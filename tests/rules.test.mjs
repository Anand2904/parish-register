// Security rule tests. Run with: npm run test:rules
// Roles: admin (parish priest), clerk (parish office), family (sees only their own family).
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
const env = await initializeTestEnvironment({ projectId: "demo-test", firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url),"utf8"), host:"127.0.0.1", port:8080 } });
const ctx = (uid, email, verified=true) => env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
const priest = ctx("o1","officialholyeucharist@gmail.com");
const results = [];
const t = async (name, p, ok) => { try { await (ok ? assertSucceeds(p) : assertFails(p)); results.push(["PASS", name]); } catch(e){ results.push(["FAIL", name, e.message.slice(0,120)]); } };
const b64 = n => "A".repeat(n);

// --- sign-up and roles
await t("parish account creates its admin user", priest.doc("users/o1").set({email:"officialholyeucharist@gmail.com", name:"Office", role:"admin"}), true);
const stranger = ctx("x1","random@gmail.com");
await t("uninvited cannot create user", stranger.doc("users/x1").set({email:"random@gmail.com", role:"clerk"}), false);
await t("uninvited cannot read families", stranger.doc("families/THE-0001").get(), false);
await t("invite needs a valid role", priest.doc("invites/bad@gmail.com").set({role:"superuser"}), false);
await t("priest invites clerk", priest.doc("invites/clerk@gmail.com").set({role:"clerk"}), true);
const clerk = ctx("c1","clerk@gmail.com");
await t("invited clerk cannot self-promote to admin", clerk.doc("users/c1").set({email:"clerk@gmail.com", role:"admin"}), false);
await t("invited clerk creates clerk user", clerk.doc("users/c1").set({email:"clerk@gmail.com", name:"C", role:"clerk"}), true);
await t("clerk cannot change own role", clerk.doc("users/c1").update({role:"admin"}), false);
await t("clerk can change own name", clerk.doc("users/c1").update({name:"Clerk One"}), true);
await t("clerk cannot invite another clerk", clerk.doc("invites/c2@gmail.com").set({role:"clerk"}), false);
await t("clerk cannot invite an admin", clerk.doc("invites/p2@gmail.com").set({role:"admin"}), false);

// --- families
await t("priest creates family", priest.doc("families/THE-0001").set({name:"Arul", members:[]}), true);
await t("priest creates second family", priest.doc("families/THE-0002").set({name:"Selvam", members:[]}), true);
await t("clerk reads family", clerk.doc("families/THE-0001").get(), true);
await t("clerk edits family", clerk.doc("families/THE-0001").update({name:"Arulraj"}), true);
await t("clerk adds members", clerk.doc("families/THE-0001").update({members:[{id:"m1", name:"Arul"}, {id:"m2", name:"Mary"}]}), true);
await t("clerk cannot remove a member", clerk.doc("families/THE-0001").update({members:[{id:"m1", name:"Arul"}]}), false);
await t("clerk can mark a member moved out", clerk.doc("families/THE-0001").update({members:[{id:"m1", name:"Arul"}, {id:"m2", name:"Mary", status:"Moved out"}]}), true);
await t("priest can remove a member", priest.doc("families/THE-0002").update({members:[]}), true);
await t("clerk cannot create family directly", clerk.doc("families/THE-0003").set({name:"B"}), false);
await t("clerk cannot delete family", clerk.doc("families/THE-0002").delete(), false);

// --- family portal accounts
await t("family invite needs a family", clerk.doc("invites/fam@gmail.com").set({role:"family"}), false);
await t("clerk gives a family portal access", clerk.doc("invites/fam@gmail.com").set({role:"family", familyId:"THE-0001"}), true);
const fam = ctx("f1","fam@gmail.com");
await t("family cannot sign up for another family", fam.doc("users/f1").set({email:"fam@gmail.com", role:"family", familyId:"THE-0002"}), false);
await t("family cannot sign up as clerk", fam.doc("users/f1").set({email:"fam@gmail.com", role:"clerk"}), false);
await t("family signs up for its own family", fam.doc("users/f1").set({email:"fam@gmail.com", name:"F", role:"family", familyId:"THE-0001"}), true);
await t("family cannot switch family", fam.doc("users/f1").update({familyId:"THE-0002"}), false);
await t("family reads its own family", fam.doc("families/THE-0001").get(), true);
await t("family cannot read another family", fam.doc("families/THE-0002").get(), false);
await t("family cannot list all families", fam.collection("families").get(), false);
await t("family cannot edit its family", fam.doc("families/THE-0001").update({name:"x"}), false);

// --- offerings
await t("clerk records offering", clerk.doc("payments/p1").set({familyId:"THE-0001", amount:500}), true);
await t("clerk records other family's offering", clerk.doc("payments/p2").set({familyId:"THE-0002", amount:300}), true);
await t("family reads its own offerings", fam.collection("payments").where("familyId","==","THE-0001").get(), true);
await t("family reads one of its receipts", fam.doc("payments/p1").get(), true);
await t("family cannot read another family's offering", fam.doc("payments/p2").get(), false);
await t("family cannot list all offerings", fam.collection("payments").get(), false);
await t("family cannot record an offering", fam.doc("payments/p3").set({familyId:"THE-0001", amount:1}), false);
await t("clerk cannot cancel offering", clerk.doc("payments/p1").update({cancelled:true}), false);
await t("priest cancels offering", priest.doc("payments/p1").update({cancelled:true}), true);

// --- requests and decisions: only the priest decides
await t("clerk creates own request", clerk.doc("requests/r1").set({type:"add", requestedBy:"c1"}), true);
await t("clerk cannot forge requester", clerk.doc("requests/r2").set({type:"add", requestedBy:"o1"}), false);
await t("clerk cannot approve", clerk.doc("decisions/r1").set({status:"approved", decidedBy:"c1"}), false);
await t("family cannot see requests", fam.collection("requests").get(), false);
await t("priest approves", priest.doc("decisions/r1").set({status:"approved", decidedBy:"o1"}), true);
await t("decision cannot be changed", priest.doc("decisions/r1").update({status:"rejected"}), false);
await t("clerk cannot withdraw decided request", clerk.doc("requests/r1").delete(), false);
await t("clerk creates request 3", clerk.doc("requests/r3").set({type:"death", requestedBy:"c1"}), true);
await t("clerk withdraws pending own request", clerk.doc("requests/r3").delete(), true);

// --- history
await t("clerk adds history as self", clerk.doc("history/h1").set({by:"c1", action:"x"}), true);
await t("clerk cannot forge history author", clerk.doc("history/h2").set({by:"o1"}), false);
await t("family cannot read history", fam.collection("history").get(), false);
await t("history cannot be edited", priest.doc("history/h1").update({action:"y"}), false);
await t("history cannot be deleted", priest.doc("history/h1").delete(), false);

// --- settings
await t("clerk reads settings", clerk.doc("settings/church").get(), true);
await t("clerk cannot change church details", clerk.doc("settings/church").set({name:"x"}), false);
await t("clerk cannot change approvers", clerk.doc("settings/approvers").set({list:[{id:"c1"}]}), false);
await t("clerk updates Anbiyam leaders", clerk.doc("settings/anbiyams").set({leaders:{}}), true);
await t("clerk cannot change the Anbiyam list", clerk.doc("settings/zones").set({list:["X"]}), false);
await t("priest changes the Anbiyam list", priest.doc("settings/zones").set({list:["St. Joseph Anbiyam"]}), true);
await t("clerk renames groups", clerk.doc("settings/groups").set({list:[]}), true);
await t("priest changes church details", priest.doc("settings/church").set({name:"x", upiId:"church@upi"}), true);
await t("family reads church details", fam.doc("settings/church").get(), true);
await t("family cannot read approvers", fam.doc("settings/approvers").get(), false);
await t("clerk uses counter", clerk.doc("counters/receipts-2026").set({last:1}), true);
await t("family cannot use counter", fam.doc("counters/receipts-2026").get(), false);

// --- certificates and groups
await t("clerk cannot issue a certificate directly", clerk.doc("certificates/c0").set({serial:"BAP/2026/0001", issuedBy:"c1"}), false);
await t("clerk requests a certificate for approval", clerk.doc("requests/rc1").set({type:"cert", requestedBy:"c1"}), true);
await t("priest issues certificate as self", priest.doc("certificates/c1").set({serial:"BAP/2026/0001", issuedBy:"o1"}), true);
await t("priest cannot forge certificate issuer", priest.doc("certificates/c2").set({serial:"BAP/2026/0002", issuedBy:"c1"}), false);
await t("clerk cannot cancel certificate", clerk.doc("certificates/c1").update({cancelled:true}), false);
await t("certificate cannot be deleted", priest.doc("certificates/c1").delete(), false);
await t("family cannot read certificates", fam.collection("certificates").get(), false);
await t("clerk adds a group member", clerk.doc("groupMembers/g1").set({groupId:"carol-youth", memberId:"m1"}), true);
await t("group membership is never deleted", priest.doc("groupMembers/g1").delete(), false);

// --- photos and documents kept in the database
await t("clerk stores a photo", clerk.doc("blobs/aa11").set({data:b64(1000), type:"image/jpeg", size:750}), true);
await t("a file over 1 MB is refused", clerk.doc("blobs/aa12").set({data:b64(1000001), type:"image/jpeg"}), false);
await t("only photos and PDFs are stored", clerk.doc("blobs/aa13").set({data:b64(10), type:"text/html"}), false);
await t("family opens a photo by its id", fam.doc("blobs/aa11").get(), true);
await t("family cannot list stored files", fam.collection("blobs").get(), false);
await t("family cannot store files", fam.doc("blobs/aa14").set({data:b64(10), type:"image/jpeg"}), false);
await t("stored files are never overwritten", clerk.doc("blobs/aa11").set({data:b64(10), type:"image/jpeg"}), false);
await t("stranger cannot open a photo", stranger.doc("blobs/aa11").get(), false);

// --- managing people
const fake = ctx("x9","officialholyeucharist@gmail.com", false);
await t("unverified parish email is not admin", fake.doc("users/x9").set({email:"officialholyeucharist@gmail.com", role:"admin"}), false);
await t("clerk cannot remove the priest", clerk.doc("users/o1").delete(), false);
await t("clerk removes a family's portal access", clerk.doc("users/f1").delete(), true);
await t("removed family loses access", fam.doc("families/THE-0001").get(), false);
await t("priest removes clerk", priest.doc("users/c1").delete(), true);
await t("removed clerk loses read", clerk.doc("families/THE-0001").get(), false);
await t("parish account cannot be removed", priest.doc("users/o1").delete(), false);

console.table(results);
console.log(results.filter(r=>r[0]==="FAIL").length, "failures of", results.length);
await env.cleanup();
if (results.some(r=>r[0]==="FAIL")) process.exit(1);
