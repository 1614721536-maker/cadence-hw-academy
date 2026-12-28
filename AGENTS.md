# Cadence Hardware Academy — Project Rules

## Content & Engineering Style (Mandatory)
- Audience: Learner advancing toward senior hardware product development with Cadence. Teach component-level reasoning, analog/digital, power, embedded interfaces, SI/PI, EMC, board bring-up and production review. ATE is an optional specialization.
- NEVER use shallow "reservoir / spillway / faucet" analogies as primary explanations.
- Always ground explanations in: per-component role, failure mode if deleted/mis-sized, concrete node voltages & currents, and multimeter/oscilloscope bench checks.

## Architecture & Persistence Invariants
- Single-file offline PWA built with React 18 + TypeScript + Vite (`vite-plugin-singlefile` -> `dist/index.html` + `public/sw.js`).
- Keep API keys (`cadence-hw-academy:tutor-config:v1`) and floating tutor window rect (`cadence-hw-academy:tutor-window:v1`) strictly separate from `UserProgress` export/import JSON.
- Maintain parity between `src/utils/orcadAuditor.ts` (browser offline auditor) and `C:/Users/1/.gemini/antigravity/scratch/hw-automation-kit/orcad_audit.py`.
- Keep `AutomationView.tsx` local file uploads isolated from built-in sample fixtures (clear residual sample strings when transitioning from sample mode to local files).

## Release & Deploy Checklist
1. Run `npm test` (Vitest) and `npm run build` (`tsc --noEmit && vite build`) with zero errors.
2. Increment `CACHE_NAME` in `public/sw.js` on every release and verify `dist/sw.js` matches.
3. Commit on `master`, copy `dist/index.html` and `dist/sw.js` to `gh-pages` via a temporary `git worktree`, commit, and remove the worktree.
4. Push both branches via local proxy `127.0.0.1:7897`:
   `git -C C:\Users\1\.gemini\antigravity\scratch\cadence-hw-academy -c http.sslBackend=openssl -c http.proxy=http://127.0.0.1:7897 -c https.proxy=http://127.0.0.1:7897 push origin master gh-pages`
