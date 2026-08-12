# Monorepo Structure

This is a Turborepo monorepo using pnpm workspaces.

## Directory Structure

```
apps/      # Deployable applications
packages/  # Shared internal packages
```

## Naming Conventions

| Type    | Location      | Name Format          | Example                |
| ------- | ------------- | -------------------- | ---------------------- |
| App     | `apps/`       | Folder name          | `www`                  |
| Package | `packages/`   | `@repo/{package}`    | `@repo/ui`             |

## Dependency Rules

- Apps **can** depend on packages
- Packages **can** depend on other packages
- Apps **cannot** depend on other apps
- Packages **cannot** depend on apps

Example in an app's `package.json`:
```json
{
  "dependencies": {
    "@repo/ui": "workspace:*"
  }
}
```

## Environment Variables (Vercel Gotcha)

**Vercel will fail to build if environment variables are not declared in `turbo.json`.**

Add global env vars to `globalEnv`:
```json
{
  "globalEnv": ["CI", "NODE_ENV", "DATABASE_URL"]
}
```

Add task-specific env vars (e.g., for a Next.js app build):
```json
{
  "tasks": {
    "build": {
      "env": ["NEXT_PUBLIC_API_URL", "NEXT_PUBLIC_SITE_URL"]
    }
  }
}
```

## pnpm Catalogs

Shared dependency versions are managed in `pnpm-workspace.yaml` using catalogs:

```yaml
catalog:
  next: 16.1.6
  zod: 4.1.12

catalogs:
  react19:
    react: 19.2.3
    react-dom: 19.2.3
```

Reference in `package.json`:
```json
{
  "dependencies": {
    "next": "catalog:",
    "react": "catalog:react19"
  }
}
```

## Common Commands

```sh
# Run all apps/packages
turbo dev
turbo build

# Target specific app/package
turbo dev --filter=www
turbo build --filter=@repo/ui
```
