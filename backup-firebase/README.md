# Firebase Rollback Backup

This folder documents the pre-Supabase Firebase backend state so you can roll back immediately if needed.

## Fast Rollback Options

### Option 1 — Git Rollback (Recommended, Instant)
Because this repository is connected to GitHub (`basenett/novakeno`), every pre-migration Firebase file is preserved intact in Git history before the Stage 5 commit:
```bash
git checkout HEAD~1 -- docs/app.js app/src/main/java/com/example/
```

### Option 2 — Preserve Firebase Config
The following Firebase configuration and security files were **never deleted or modified** during the Supabase migration:
- `/firestore.rules`
- `/firebase.json`
- `/firebase-blueprint.json`
- `/app/google-services.json`
- `/app/build.gradle.kts` (signing, package name, Firebase dependencies untouched)
- `/docs/terms.html`, `/docs/privacy.html`, `/docs/index.html`, `/docs/styles.css`
