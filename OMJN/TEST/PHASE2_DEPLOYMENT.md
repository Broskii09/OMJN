# OMJN Phase 2 — controlled release process

## Scope and authority

Phase 2 starts from review commit da34a7e67b310e6417e16661fa90a9bdfdb7e1b0. Phase 1's last verified executable baseline was 2666e78bd7335e72fd99e933b68b3f1731c4fa33 (48/48 Playwright tests, two consecutive green runs). Current work is on omjn-phase2-deployment. Production and the parent Pages repository are out of scope. No runtime source, release marker, Pages settings, existing asset, or unrelated website is intentionally changed. The legacy PowerShell helpers remain unchanged; DO NOT run them for this release workflow.

The repository hosts multiple projects through GitHub Pages. The Pages settings endpoint is not accessible through the connector, so the exact configured publishing source cannot be independently confirmed. Prior Pages history shows successful main-branch deployments. Do not switch the entire site to an OMJN-only Pages artifact. This phase creates scoped, verified release candidates and a local staging tool; actual hosted publishing still requires separate explicit authorization, a verified hosting configuration, and review of the exact release commit. Branch protection and merge requirements have not been enabled.

## Release architecture

1. On an OMJN review branch, CI checks runtime JS syntax, runs Node release-tool tests, installs locked dependencies and Chromium on Ubuntu 24.04, and runs all 48 existing Playwright cases.
2. Only on an OMJN branch push/manual run (not pull requests), after all prior gates pass, build a TEST candidate from the exact Git commit SHA. The release builder reads Git blobs, not mutable working-tree files.
3. Verify all candidate file hashes, generated metadata and the literal local page/manifest references. Serve the candidate at /OMJN/TEST/ on loopback; verify every manifest-listed byte over HTTP and open all four packaged pages in Chromium. Third-party network access is blocked in this packaged smoke test; the regular suite remains unchanged.
4. CI uploads an OMJN-only TEST release artifact after all gates succeed. It has read-only repository permission and no publishing step.
5. Obtain separate owner approval to stage the exact approved artifact on a dedicated TEST release branch. Review the staged diff and the target HEAD. The stage command cannot commit, push, merge or deploy.
6. After approved TEST publishing, verify all hosted bytes against the same approved artifact and perform real hosted browser/production-workflow checks.
7. Only after hosted TEST acceptance and explicit production approval, generate a production candidate from those same verified TEST runtime bytes. Review production-specific configuration and asset implications first. Use a separate production release branch. Verify the exact production artifact and approve the resulting production manifest hash before staging.
8. After authorized publishing, run hosted hash verification against production and conduct manual operational smoke checks. Keep the previous approved release for rollback.

## Artifact and release identity

Allowed top-level files: launcher, Operator, Viewer, Soundboard HTML; app.css and the four runtime JS files; both favicons; the ads manifest; optional active soundboard/ad example manifests. Allowed media extensions under assets/ and sounds/; no archived ZIP, developer scripts, tests, node_modules, documentation, example soundboard manifest, hidden files or historical runnable application copies. Existing legacy images within assets/ are intentionally retained because locally configured paths may reference them. This is a conservative release allowlist, not a cleanup of existing published files. No existing public files are deleted.

The generated site-version.json retains the original version/updatedAt/environment schema. Version format: full source SHA + first 16 hex characters of runtime fingerprint + target environment. updatedAt is the source commit timestamp (not an assertion of the actual publish time). The release-manifest.json records full source SHA, environment, runtime SHA-256, byte size and SHA-256 for each file including the version marker, and the approved TEST manifest digest for production candidates. The manifest itself is verified through its separately approved SHA-256. The same source and runtime bytes produce deterministic output. Environment identities differ. Rollback to an earlier release changes the version value, which the existing refresh logic detects.

A digest establishes identity/integrity, not authorization or CI attestation by itself. Obtain it from the actual successful, trusted CI run, not from an untrusted ZIP or user-supplied manifest. The CLI checks the approved identity and environment; it does not call GitHub to prove the run succeeded or grant permissions. Never stage an arbitrary locally generated candidate as if it were CI-approved.

## Commands (Node 22, Git)

Run from OMJN/TEST in the review checkout. Paths shown in angle brackets are placeholders. Output paths must not exist; the build output parent directory must already exist and be outside the repository. Keep downloaded bundles outside the checkout.

    node --test scripts/release.test.cjs
    npm ci
    npm run test:smoke:all
    node scripts/release.cjs build --repo <repo-root> --ref <full-source-sha> --out <external-new-bundle-path>
    node scripts/release.cjs verify --bundle <bundle>
    node scripts/release-smoke.cjs <test-bundle>

The build command always targets TEST. Local builds are useful for diagnosis, not authorization. For a real release, download the artifact named omjn-test-release-<full-source-sha> from a successful OMJN TEST Playwright run. Record the run URL, source SHA, manifest SHA-256 and runtime SHA-256 from the build log. Verify extracted bytes.

### Authorized TEST staging (not performed in Phase 2)

Use a clean disposable checkout/worktree at the explicitly reviewed current main SHA. Create a new omjn-release-test-* branch at that SHA. Invoke the reviewed script from the review checkout with the target checkout path:

    node scripts/release.cjs stage --bundle <approved-test-bundle> --repo <target-checkout> --environment test --expected-head <target-base-sha> --approve-source <tested-source-sha> --approve-manifest <approved-test-manifest-sha256>

The stage operation requires the named release branch, clean index/worktree, exact expected HEAD and matching approved bundle. It rejects linked destinations and unlisted active media manifests, writes only verified allowlisted bytes and stages exact target paths; no deletions. If a destination has a media manifest absent from the candidate, staging fails before writing. Review that configuration explicitly rather than silently merging or deleting it. Inspect git diff --cached --name-status and git diff --cached before deciding to commit. A failed stage may leave partial working-tree changes: stop and inspect/discard the disposable checkout, do not push. No automatic commit or push is implemented.

After explicit publishing approval and successful Pages deployment:

    node scripts/release.cjs hosted --bundle <approved-test-bundle> --base https://broskii09.github.io/OMJN/TEST/ --approve-source <tested-source-sha> --approve-manifest <approved-test-manifest-sha256>

The hosted verifier checks every listed file plus the manifest against the trusted local bundle, requires the environment-specific base path, refuses redirects, and fails on stale or modified bytes. It is not a browser QA or external media verification tool. The same verifier is used against loopback during packaged smoke.

### Authorized production promotion (not performed in Phase 2)

Do not promote until TEST has been independently verified and the owner explicitly approves. In particular, TEST currently defaults to InSeitz Media Logo.png whereas production has a separate sponsor asset; review this and other environment-specific defaults before approving runtime promotion. Do not replace production with a build whose TEST-specific branding or configuration has not been approved.

    node scripts/release.cjs promote --bundle <approved-test-bundle> --out <external-new-prod-bundle-path> --approve-source <tested-source-sha> --approve-manifest <approved-test-manifest-sha256>

The result has identical runtime bytes and runtime fingerprint; only version/manifest metadata changes. Record and independently approve the resulting production manifest digest. Use a clean omjn-release-prod-* branch from the explicitly reviewed current main SHA.

    node scripts/release.cjs stage --bundle <approved-prod-bundle> --repo <target-checkout> --environment prod --expected-head <target-base-sha> --approve-source <tested-source-sha> --approve-manifest <approved-prod-manifest-sha256>

Production staging cannot write OMJN/TEST/ or unrelated website paths. Verify staged paths and obtain separate publishing approval. After authorized publishing:

    node scripts/release.cjs hosted --bundle <approved-prod-bundle> --base https://broskii09.github.io/OMJN/ --approve-source <tested-source-sha> --approve-manifest <approved-prod-manifest-sha256>

## Rollback and release records

Before publishing, record previous production/TEST commit, approved bundle digest and release identity. Store a durable copy of each approved bundle outside GitHub Actions (CI artifacts expire after 30 days). Retain the release commit and its previous baseline in Git. For a manifest-backed previous release, stage that exact older approved environment bundle on a fresh release branch, review changes, obtain approval, publish and verify it. The changed version will prompt existing tabs. For the initial legacy baseline without a manifest, prepare a scoped revert of the exact release commit on a separate branch, audit the resulting paths, and verify a new distinct version marker so existing tabs detect rollback. No force-push, broad directory restore, or deletion of user-configurable media. Existing unlisted files are deliberately not removed; hosted hash verification covers the manifest-listed files, not a directory listing of all files on Pages.

Release record template: environment; source commit; successful CI run URL; source/target SHA; runtime and manifest hashes; candidate archive storage; owner approval; publishing commit/run URL; hosted verification output; operational smoke checklist; rollback reference.

## Remaining limitations / release blockers

- No live deployment, Pages migration, DNS/config change or merge performed. Existing shared Pages publish source needs confirmation before any release. Existing docs, ZIPs and historical directories already tracked in main are not removed from the currently hosted tree; exclusion applies to the release bundle only. Changing public hosting content requires a separately scoped migration.
- No enforced main branch protection or external approval rule has been installed. The gated artifact workflow and local branch checks cannot prevent someone manually bypassing the pipeline or using the legacy helper. Enforce protected merge checks/approval once the publishing architecture is approved.
- Hosted verification is implemented, but actual public endpoints have not been tested against a newly deployed candidate. Packaged smoke is a loopback simulation of the hosted path, not proof of actual Pages behavior.
- Production promotion is deliberately not executed. Production sponsor status mismatch, persistence recovery, concurrent Operator authority, external audio/Drive integration, offline behavior, visual accessibility and endurance remain separate work.
- No site-version.json is bumped in source during review work. Generated version markers are part of candidate artifacts only.
- Existing state, Viewer, timer, queue, soundboard, refresh, House Band, special slots, Crowd Prompt and Last Call logic is unchanged. Full original regression suite is retained and required. Do not interpret local fixture tests as verification of actual live application state.
