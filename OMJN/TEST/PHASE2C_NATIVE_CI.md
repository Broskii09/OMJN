# OMJN Phase 2C — dedicated repository integration

## Authority and scope

Broskii09/OMJN is the sole development repository. Migrated production source is b9d5d66e47f88a30617292b8aaa05b288fddcfed; migrated Phase 1 is 64442bafce4935fcc83975ce32c8a5b79e710eac; migrated Phase 2A is 81c235c1678a2e8c47e8e41edf725b0b38a68dfe. The first native CI run (48451677765) passed all 48 application tests, 9 infrastructure tests, and 4 packaged pages / 24 files. Its runtime SHA-256 matches the original verified Phase 2A build: 9881abda6b4121e442f0f35ecf3132df8e84dcbd88620e67734b1c8a29aa8784. Migration retained the original source layout and all 221 filtered commits.

Phase 2C changes live only on omjn-phase2c-native-ci until reviewed. GitHub Pages remains disabled. No publish workflow, deployment permission, new secret, production promotion, release tag or merge is authorized. Do not change the original shared repository. Historical Phase 1/2 documents remain evidence, not current deployment instructions. Do not run the legacy PowerShell deployment helpers.

## Source layout and preview artifact

Keep OMJN/ as the production source and OMJN/TEST/ as the development source for now. Do not conflate the repository-relative source paths with project-site URLs. The intended project Pages URL is /OMJN/ and its test URL /OMJN/TEST/. The Pages document root must therefore contain index.html and other production runtime files directly, and a TEST/ subdirectory with the independent TEST candidate. Publishing the source checkout or the outer preview folder would be incorrect.

The dedicated CI builds an exact-commit TEST candidate as before. Release build/stage commands now require the sole origin fetch and push URL to identify Broskii09/OMJN (HTTPS or explicitly supported SSH spelling). This prevents accidentally selecting the former shared repository, not malicious manipulation of local Git config. They never push or commit.

The preview assembler reads production runtime bytes from the pinned migrated production baseline commit (not the development branch's production copy), retains its original site-version.json byte-for-byte, validates the TEST candidate against its manifest/source, and assembles site/ with TEST/ nested inside. The assembly-report.json sits outside site/ and records production source/version, TEST source/version/manifest digest, every path, byte count and SHA-256, and an overall fingerprint. It explicitly labels the preview as not approved for publishing. A rehearsal is not a production release or promotion.

CI verifies assembly against the pinned inputs, serves the complete site at /OMJN/ in a temporary loopback HTTP server, checks every file's served SHA-256 and opens the four pages in each environment. A synthetic storage probe verifies distinct namespaces under a common origin; this does not establish real hosted data migration or all multi-operator behaviors. Third-party network is blocked during packaged smoke. Existing runtime app, production version, media, and application regression assertions remain unchanged.

## CI / review flow

The required job is **Run TEST Playwright suite** in workflow **OMJN TEST Playwright**. It runs on all pushes and pull requests, including docs-only changes, once the workflow is adopted on the corresponding branch. It uses read-only repository permissions, non-persisted checkout credentials, Ubuntu 24.04, Node 22, locked npm install, syntax check, all Node infrastructure tests, all 48 existing Playwright cases, the packaged TEST smoke, and combined-site smoke. Superseded runs on the same ref are canceled. Pull requests are checked but do not upload release candidates. Non-PR successes upload two review artifacts (30-day retention), not a Pages artifact or GitHub Release.

Branch policy:
- main: protected production/release source. No direct changes, force pushes or deletion. Do not merge a new application release here until explicitly approved.
- develop: protected integration branch, initially based on the verified migrated Phase 2A branch. Changes via PR from review branches only. The Phase 2C PR should be reviewed and the required checks observed before adopting it. No Pages publication results from a PR/merge.
- omjn-phase*: review branches. Short-lived future feature branches may use feature/*.
- omjn-release-test-* and omjn-release-prod-*: scoped staging proposals, never auto-published. Approve exact source and manifest identities; review the staged file diff. Do not allow a release staging branch to bypass PR checks.

## Native protection settings — owner action required

The connected repository tool can create branches/files/PRs but exposes no ruleset or branch-protection mutation action. A ruleset described here is NOT enforced until the owner creates it in GitHub and the resulting settings are verified.

Open https://github.com/Broskii09/OMJN/settings/rules and create a new branch ruleset named OMJN protected branches. Set enforcement Active. Target the default branch (main) and branch pattern develop (exact). Leave the bypass list empty. Enable Restrict deletions, Block force pushes, Require a pull request before merging, Require status checks to pass, and Require branches to be up to date before merging. Select the exact job check Run TEST Playwright suite from GitHub Actions after it appears in the selector. If the selector shows a qualified check name, confirm it corresponds to this workflow/job rather than an unrelated run. For a single maintainer, choose zero required approving reviews initially, so the owner can review and merge their own PR; require one independent approval if a second eligible maintainer is available. Require conversation resolution if desired. Do not enable a merge queue or restrict updates to bypass actors for this initial configuration. Do not require a deployment to succeed (Pages is disabled).

Before activating checks, verify a PR actually reports the job. The migrated main workflow still has its old path filters until intentionally updated by PR; do not treat a green legacy check as certification of this new pipeline. Native rules are not retroactively applied by editing workflow files. Validate the ruleset and branch protection status through the repository API after saving. Keep GitHub Pages disabled.

## Release boundary and future cutover

CI artifacts are review-only. A SHA-256 proves byte identity, not approval or CI attestation; retain the successful trusted run URL, head SHA, and manifest digest. For a future authorized release, require a successful run of this full workflow on the protected develop/main branch as appropriate and validate its exact artifact ID/digest. Perform TEST publishing and hosted verification before approving promotion. Preserve production branding and configuration; the existing sponsor defaults differ between environments. Do not replace the original production runtime with TEST merely to assemble a site preview.

Actual Pages integration will require a separate approved change: confirm routing of the new project site vs the existing shared directory, preserve the /OMJN/ and /OMJN/TEST/ paths, configure GitHub Actions as the publishing source only at cutover, and use a dedicated deployment environment/approval gate. The future Pages artifact must package site/ only, not assembly-report.json, developer files or historical archives. Never deploy the rehearsal artifact as an approved release. Retain prior approved combined site artifacts outside the 30-day Actions retention period. Roll back by republishing the previously approved environment bytes and compatible version markers after explicit authorization; verify actual hosted contents and live show behavior. Do not delete existing media or reset browser storage. Review credentials and external provider restrictions before publication.

## Acceptance checklist

- Original repository untouched; new main and previously migrated branch tips unchanged.
- Pages disabled; no publishing step or permissions.
- Existing 48 Playwright tests retained; infrastructure tests include dedicated-origin safety and combined site integrity.
- Full CI passes on exact review commit and produces both verified artifacts.
- Verify eight packaged pages and all served files, with both environment scopes.
- Create protected integration branch, review PR, and verify native ruleset (owner action where required).
- No production promotion, cutover or runtime state refactor until separately approved.
