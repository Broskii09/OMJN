# OMJN — Recovery checkpoint operating procedure v1.0

**Approved by the owner: December 22, 2026.** The owner authorized a permanent procedure to place existing recovery checkpoints in the development repository, maintain an index, continue saving copies in the OMJN project files, and preserve all protected references and hosted TEST. This is an additive administrative procedure under the existing approved Website Coding Operating Manual v1.0 and OMJN Operating Addendum v1.0; it does not change any application requirements, evidence gates, or release authority.

## Authoritative locations

- Repository: `Broskii09/OMJN`, development branch `omjn-phase3-state-reliability`, `OMJN/TEST/docs/checkpoints/`.
- Start with [README.md — checkpoint index](README.md). Exactly one record is explicitly designated as the current operational checkpoint. Older records remain historical and immutable; a historical checkpoint or continuation prompt is never itself active permission.
- Save a private copy of each checkpoint, the procedure and updated index in the OMJN ChatGPT project files. Maintain the original bytes for historical records. Do not rely solely on chat history. Do not duplicate unchanged existing project files; use the verified identity/version for updates to the index, not replacements of immutable historical checkpoints.
- Development is a public repository. Review each document before committing. Keep credentials, secrets, private data, private media, personal identifiers, private storage/Library identifiers and restricted/raw evidence in the private project or approved evidence store only. If a repository-safe copy differs, label the omissions and record its SHA-256 separately from the private original. Do not silently alter substantive requirement, authorization, evidence or historical-status text. Stop if meaningful redaction or uncertainty would compromise a record.

## When to record a checkpoint

Create a dated record at a meaningful completed or interrupted increment, certified candidate, material failure or blocker, hosted TEST/rollback milestone, human acceptance decision, or substantial handoff. Prefer one coherent checkpoint at a milestone rather than one per trivial action, screenshot or test. Use a descriptive dated filename, adding a short exact candidate SHA or sequence if necessary to disambiguate; never overwrite an earlier record. Corrections are separate dated supplements/index updates, not historical rewrites.

At a minimum record:

- actual scope and owner approval, governing sources/amendments, decisions, limitations and open obligations;
- exact owner/repo/branch/app directory, full code commit/tree and exact protected refs, plus latest hosted/source artifact identities separately;
- planned vs implemented vs tested vs certified vs measured/human accepted vs deployed vs live verified, test counts and run/job/artifact IDs and hashes, evidence retention and unresolved failures;
- intentional changes, critical feature regression check (Verified unchanged; Affected intentionally; Not verified), scope limitations, preservation and rollback;
- next safe action, explicit required authorization if applicable, and a self-contained continuation prompt; no claims of execution without evidence.

## Commit and readback discipline

1. Reconcile the actual repository branch, complete approved scope, relevant evidence and protected refs read-only before writing. Check the existing index, record supersession and confirm current release provenance. Do not infer authorization from an older checkpoint or prior CI pass.
2. Prepare the new checkpoint and update the single current pointer/index. Record file origin/status, public-copy SHA-256 and known privacy omissions. Preserve all other historical files. Retain copies in project files. If save/commit cannot be verified, disclose the missing copy and do not pretend both succeeded.
3. Use one coherent documentation-only commit to the development branch for checkpoint changes (and the index). Prefer bundling with an already-authorized coherent documentation/source increment when appropriate; do not rewrite history or make a simultaneous unrelated implementation. Maintain protected main/develop/recovery branches, exact release anchors, workflows, production and the hosted TEST repository unchanged. Do not stage/publish/deploy, merge, remote rollback, modify workflows, run destructive helpers or initiate later phases under this procedure.
4. Read back the exact committed tree, changed paths, byte hashes, branch head and protected references. Use expected-old SHA and non-force update only; stop on drift, failed transaction or scope expansion.
5. Do not manually rerun source CI merely for unchanged runtime files or repeat accepted captures. Leave all existing automatic CI and required checks intact; report automatic runs/status if triggered by the documentation commit. Certified runtime source stays pinned to its exact original certified SHA and artifact. A docs-only successor is not the release candidate, a new source certification, or a new publication authorization. Do not rebuild or replace a certified release merely to reflect documentation. No deployments or production changes.
6. For read-only/no-repository-change tasks, creation of a private checkpoint may continue if permitted, but defer the repo sync until an authorized documentation write is allowed; flag pending sync explicitly. The current owner's narrower or newer instructions always take precedence. If connector access is unavailable or a public-safe archival copy cannot be made, save the permitted copy, disclose the gap, stop rather than doing unrelated work.
7. On resumption read the current index, latest checkpoint, applicable original requirements and approvals; independently recheck live refs/status. Do not automatically carry forward authorizations that were limited to another candidate or phase. Request owner acceptance/implementation/release authority separately as required.

This standing procedure authorizes routine checkpoint documentation maintenance on the designated development branch only, not indefinite automation, workflow changes, source edits, testing beyond existing authorized gates, or deployment.
