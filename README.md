# Package Cooldown Smoke Test

This launcher exercises Pinokio's built-in package cooldown policy for:

- `npm`
- `npx`
- `uv`
- `uvx`

It compares three modes:

- default behavior, which should use Pinokio's built-in `72h` cooldown
- strict behavior, which forces `PINOKIO_PACKAGE_COOLDOWN=10000d` so installs should fail
- off behavior, which sets `PINOKIO_PACKAGE_COOLDOWN=off` so installs should succeed normally

## Recommended flow

1. Click `Install`
2. Click `Default Checks`
3. Click `Default npm Fallback Proof`
4. Click `Default uv Fallback Proof`
5. Click `Strict Checks`
6. Click `Strict npm Install`
7. Click `Strict npx Run`
8. Click `Strict uv Install`
9. Click `Strict uvx Run`
10. Click `Off Checks`
11. Click `Off npm Install`
12. Click `Off npx Run`
13. Click `Off uv Install`
14. Click `Off uvx Run`

## What to look for

- `Default Checks` should show `NPM_CONFIG_BEFORE`, `npm_config_before`, and `UV_EXCLUDE_NEWER` set automatically.
- `Default npm Fallback Proof` should find a package whose latest npm release is newer than the cutoff, install it unpinned, and show that the installed version is older than the latest one.
- `Default uv Fallback Proof` should do the same for PyPI through `uv`.
- `Strict Checks` should show the same variables, but with a much older cutoff derived from `10000d`.
- `Strict npm Install`, `Strict npx Run`, `Strict uv Install`, and `Strict uvx Run` should fail because the cooldown is unrealistically strict.
- `Off Checks` should show those variables as unset.
- `Off npm Install`, `Off npx Run`, `Off uv Install`, and `Off uvx Run` should succeed.

## Notes

- The launcher forces fresh local caches for npm/npx and uv/uvx so the commands actually exercise resolution instead of reusing stale cache state.
- This smoke test covers the cooldown-based protection path only.
- Raw `pip` and `python -m pip` are intentionally not part of this launcher because the current cooldown implementation does not cover them.
