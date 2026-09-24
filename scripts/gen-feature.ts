import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function toPascalCase(str: string): string {
  return str
    .replace(/(?:^\w|[A-Z]|\b\w)/g, (word) => word.toUpperCase())
    .replace(/[\s-_]+/g, '');
}

function toCamelCase(str: string): string {
  const pascal = toPascalCase(str);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

function toKebabCase(str: string): string {
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

function toSnakeCase(str: string): string {
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toLowerCase();
}

function pluralize(str: string): string {
  if (str.endsWith('y') && !/[aeiou]y$/i.test(str)) {
    return str.slice(0, -1) + 'ies';
  }
  if (str.endsWith('s') || str.endsWith('x') || str.endsWith('z') || str.endsWith('ch') || str.endsWith('sh')) {
    return str + 'es';
  }
  return str + 's';
}

interface FeatureConfig {
  name: string;
  pascal: string;
  camel: string;
  kebab: string;
  pluralCamel: string;
  pluralKebab: string;
  pluralPascal: string;
  tableName: string;
}

function buildConfig(rawName: string): FeatureConfig {
  const pascal = toPascalCase(rawName);
  const camel = toCamelCase(pascal);
  const kebab = toKebabCase(pascal);
  const pluralCamel = pluralize(camel);
  const pluralKebab = pluralize(kebab);
  const pluralPascal = pluralize(pascal);
  const tableName = toSnakeCase(pluralPascal);

  return {
    name: rawName,
    pascal,
    camel,
    kebab,
    pluralCamel,
    pluralKebab,
    pluralPascal,
    tableName,
  };
}

function getNextMigrationNumber(migrationsDir: string): string {
  if (!fs.existsSync(migrationsDir)) {
    return '016';
  }
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql'));
  let maxNum = 0;
  for (const f of files) {
    const match = f.match(/^(\d+)_/);
    if (match && match[1]) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return String(maxNum + 1).padStart(3, '0');
}

export function generateFeature(rawName: string, isCleanup = false) {
  const config = buildConfig(rawName);
  const { pascal, camel, pluralCamel, pluralKebab, pluralPascal, tableName } = config;

  const migrationsDir = path.join(ROOT_DIR, 'server', 'infrastructure', 'db', 'migrations');
  const entitiesDir = path.join(ROOT_DIR, 'server', 'domain', 'entities');
  const interfacesDir = path.join(ROOT_DIR, 'server', 'domain', 'interfaces');
  const reposDir = path.join(ROOT_DIR, 'server', 'infrastructure', 'repositories');
  const servicesDir = path.join(ROOT_DIR, 'server', 'domain', 'services');
  const dtosDir = path.join(ROOT_DIR, 'server', 'api', 'dtos');
  const controllersDir = path.join(ROOT_DIR, 'server', 'api', 'controllers');
  const routesDir = path.join(ROOT_DIR, 'server', 'api', 'routes');
  const frontendDir = path.join(ROOT_DIR, 'src', 'features', pluralKebab);

  const sharedRepoFile = path.join(reposDir, 'SharedUserRepository.ts');
  const appFile = path.join(ROOT_DIR, 'server', 'app.ts');
  const tenancyTestFile = path.join(ROOT_DIR, 'server', 'tenancy-guard.test.ts');

  // Find existing migration file for this entity if any
  let migrationFile = '';
  if (fs.existsSync(migrationsDir)) {
    const existing = fs.readdirSync(migrationsDir).find((f) => f.includes(`_${tableName}.sql`));
    if (existing) {
      migrationFile = path.join(migrationsDir, existing);
    }
  }
  if (!migrationFile) {
    const nextNum = getNextMigrationNumber(migrationsDir);
    migrationFile = path.join(migrationsDir, `${nextNum}_${tableName}.sql`);
  }

  const filesMap: Record<string, string> = {
    [migrationFile]: `-- ${path.basename(migrationFile, '.sql')}: ${pascal} schema.
-- Tenant-scoped ledger pattern with foreign key and index on org_id.

CREATE TABLE IF NOT EXISTS ${tableName} (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_${tableName}_org ON ${tableName}(org_id);
`,

    [path.join(entitiesDir, `${pascal}.ts`)]: `import crypto from 'crypto';

export class ${pascal} {
  constructor(
    public readonly id: string,
    public readonly orgId: string,
    public name: string,
    public description: string | null,
    public readonly createdAt: Date,
    public updatedAt: Date
  ) {}

  static create(orgId: string, name: string, description: string | null = null): ${pascal} {
    const now = new Date();
    return new ${pascal}(
      crypto.randomUUID(),
      orgId,
      name,
      description,
      now,
      now
    );
  }
}
`,

    [path.join(interfacesDir, `I${pascal}Repository.ts`)]: `import { ${pascal} } from '../entities/${pascal}';

export interface I${pascal}Repository {
  save(item: ${pascal}): Promise<void>;
  findById(id: string, orgId: string): Promise<${pascal} | null>;
  findAllByOrg(orgId: string): Promise<${pascal}[]>;
  delete(id: string, orgId: string): Promise<boolean>;
}
`,

    [path.join(reposDir, `Sqlite${pascal}Repository.ts`)]: `import { I${pascal}Repository } from '../../domain/interfaces/I${pascal}Repository';
import { ${pascal} } from '../../domain/entities/${pascal}';
import { db } from '../database';

interface ${pascal}Row {
  id: string;
  org_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export class Sqlite${pascal}Repository implements I${pascal}Repository {
  private mapRow(row: ${pascal}Row): ${pascal} {
    return new ${pascal}(
      row.id,
      row.org_id,
      row.name,
      row.description,
      new Date(row.created_at),
      new Date(row.updated_at)
    );
  }

  async save(item: ${pascal}): Promise<void> {
    const stmt = db.prepare(\`
      INSERT INTO ${tableName} (id, org_id, name, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        updated_at = excluded.updated_at
      WHERE ${tableName}.org_id = excluded.org_id
    \`);

    stmt.run(
      item.id,
      item.orgId,
      item.name,
      item.description,
      item.createdAt.toISOString(),
      item.updatedAt.toISOString()
    );
  }

  async findById(id: string, orgId: string): Promise<${pascal} | null> {
    const row = db
      .prepare('SELECT * FROM ${tableName} WHERE id = ? AND org_id = ?')
      .get(id, orgId) as ${pascal}Row | undefined;
    return row ? this.mapRow(row) : null;
  }

  async findAllByOrg(orgId: string): Promise<${pascal}[]> {
    const rows = db
      .prepare('SELECT * FROM ${tableName} WHERE org_id = ? ORDER BY created_at DESC')
      .all(orgId) as ${pascal}Row[];
    return rows.map((r) => this.mapRow(r));
  }

  async delete(id: string, orgId: string): Promise<boolean> {
    const res = db
      .prepare('DELETE FROM ${tableName} WHERE id = ? AND org_id = ?')
      .run(id, orgId);
    return res.changes > 0;
  }
}
`,

    [path.join(reposDir, `Pg${pascal}Repository.ts`)]: `import { I${pascal}Repository } from '../../domain/interfaces/I${pascal}Repository';
import { ${pascal} } from '../../domain/entities/${pascal}';
import { pgExecutor } from '../pg';

interface ${pascal}Row {
  id: string;
  org_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export class Pg${pascal}Repository implements I${pascal}Repository {
  private mapRow(row: ${pascal}Row): ${pascal} {
    return new ${pascal}(
      row.id,
      row.org_id,
      row.name,
      row.description,
      new Date(row.created_at),
      new Date(row.updated_at)
    );
  }

  async save(item: ${pascal}): Promise<void> {
    await pgExecutor.query(
      \`INSERT INTO ${tableName} (id, org_id, name, description, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT(id) DO UPDATE SET
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         updated_at = EXCLUDED.updated_at
       WHERE ${tableName}.org_id = EXCLUDED.org_id\`,
      [
        item.id,
        item.orgId,
        item.name,
        item.description,
        item.createdAt.toISOString(),
        item.updatedAt.toISOString(),
      ]
    );
  }

  async findById(id: string, orgId: string): Promise<${pascal} | null> {
    const res = await pgExecutor.query<${pascal}Row>(
      'SELECT * FROM ${tableName} WHERE id = $1 AND org_id = $2',
      [id, orgId]
    );
    return res.rows[0] ? this.mapRow(res.rows[0]) : null;
  }

  async findAllByOrg(orgId: string): Promise<${pascal}[]> {
    const res = await pgExecutor.query<${pascal}Row>(
      'SELECT * FROM ${tableName} WHERE org_id = $1 ORDER BY created_at DESC',
      [orgId]
    );
    return res.rows.map((r) => this.mapRow(r));
  }

  async delete(id: string, orgId: string): Promise<boolean> {
    const res = await pgExecutor.query(
      'DELETE FROM ${tableName} WHERE id = $1 AND org_id = $2',
      [id, orgId]
    );
    return (res.rowCount ?? 0) > 0;
  }
}
`,

    [path.join(servicesDir, `${pascal}Service.ts`)]: `import { I${pascal}Repository } from '../interfaces/I${pascal}Repository';
import { ${pascal} } from '../entities/${pascal}';
import { ValidationException } from '../exceptions/ValidationException';
import { NotFoundException } from '../exceptions/NotFoundException';

export class ${pascal}Service {
  constructor(private readonly repository: I${pascal}Repository) {}

  async create(orgId: string, name: string, description?: string | null): Promise<${pascal}> {
    if (!name || name.trim().length === 0) {
      throw new ValidationException('Validation failed', { name: 'Name is required' });
    }

    const item = ${pascal}.create(orgId, name.trim(), description?.trim() || null);
    await this.repository.save(item);
    return item;
  }

  async getById(id: string, orgId: string): Promise<${pascal}> {
    const item = await this.repository.findById(id, orgId);
    if (!item) {
      throw new NotFoundException('${pascal} not found');
    }
    return item;
  }

  async list(orgId: string): Promise<${pascal}[]> {
    return this.repository.findAllByOrg(orgId);
  }

  async delete(id: string, orgId: string): Promise<void> {
    const existing = await this.repository.findById(id, orgId);
    if (!existing) {
      throw new NotFoundException('${pascal} not found');
    }
    await this.repository.delete(id, orgId);
  }
}
`,

    [path.join(dtosDir, `${pascal}DTO.ts`)]: `import { z } from 'zod';

export const Create${pascal}Schema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  description: z.string().max(1000).optional().nullable(),
});

export type Create${pascal}DTO = z.infer<typeof Create${pascal}Schema>;

export const Update${pascal}Schema = z.object({
  name: z.string().min(1, 'Name is required').max(255).optional(),
  description: z.string().max(1000).optional().nullable(),
});

export type Update${pascal}DTO = z.infer<typeof Update${pascal}Schema>;

export interface ${pascal}ResponseDTO {
  id: string;
  orgId: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}
`,

    [path.join(controllersDir, `${pascal}Controller.ts`)]: `import { Request, Response, NextFunction } from 'express';
import { ${pascal}Service } from '../../domain/services/${pascal}Service';
import { TenantRequest } from '../middleware/resolveTenant';
import { Create${pascal}Schema } from '../dtos/${pascal}DTO';

export class ${pascal}Controller {
  constructor(private readonly service: ${pascal}Service) {}

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const r = req as TenantRequest;
      const items = await this.service.list(r.tenant.orgId);
      res.json(
        items.map((i) => ({
          id: i.id,
          orgId: i.orgId,
          name: i.name,
          description: i.description,
          createdAt: i.createdAt.toISOString(),
          updatedAt: i.updatedAt.toISOString(),
        }))
      );
    } catch (err) {
      next(err);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const r = req as TenantRequest;
      const item = await this.service.getById(req.params.id as string, r.tenant.orgId);
      res.json({
        id: item.id,
        orgId: item.orgId,
        name: item.name,
        description: item.description,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      });
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const r = req as TenantRequest;
      const parsed = Create${pascal}Schema.parse(req.body);
      const item = await this.service.create(r.tenant.orgId, parsed.name, parsed.description);
      res.status(201).json({
        id: item.id,
        orgId: item.orgId,
        name: item.name,
        description: item.description,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      });
    } catch (err) {
      next(err);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const r = req as TenantRequest;
      await this.service.delete(req.params.id as string, r.tenant.orgId);
      res.json({ message: '${pascal} deleted successfully' });
    } catch (err) {
      next(err);
    }
  };
}
`,

    [path.join(routesDir, `${camel}Routes.ts`)]: `import { Router } from 'express';
import { ${pascal}Controller } from '../controllers/${pascal}Controller';
import { ${pascal}Service } from '../../domain/services/${pascal}Service';
import {
  ${camel}Repository,
  userRepository,
} from '../../infrastructure/repositories/SharedUserRepository';
import { authenticate } from '../middleware/authenticate';
import { createRequireActiveUser } from '../middleware/requireActiveUser';
import { resolveTenant } from '../middleware/resolveTenant';

const router = Router();
const ${camel}Service = new ${pascal}Service(${camel}Repository);
const ${camel}Controller = new ${pascal}Controller(${camel}Service);

const requireActiveUser = createRequireActiveUser(userRepository);

router.get('/', authenticate, requireActiveUser, resolveTenant, ${camel}Controller.list);
router.get('/:id', authenticate, requireActiveUser, resolveTenant, ${camel}Controller.getById);
router.post('/', authenticate, requireActiveUser, resolveTenant, ${camel}Controller.create);
router.delete('/:id', authenticate, requireActiveUser, resolveTenant, ${camel}Controller.delete);

export { router as ${camel}Routes };
`,

    [path.join(frontendDir, 'api', `${camel}Api.ts`)]: `import { z } from 'zod';
import { apiClient } from '@/lib/axios';

export const ${pascal}Schema = z.object({
  id: z.string(),
  orgId: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ${pascal} = z.infer<typeof ${pascal}Schema>;

export const Create${pascal}Schema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
});

export type Create${pascal}DTO = z.infer<typeof Create${pascal}Schema>;

export const ${camel}Api = {
  list: async (): Promise<${pascal}[]> => {
    const response = await apiClient.get('/${pluralKebab}');
    const items = Array.isArray(response.data) ? response.data : response.data.data;
    return z.array(${pascal}Schema).parse(items);
  },

  getById: async (id: string): Promise<${pascal}> => {
    const response = await apiClient.get(\`/${pluralKebab}/\${id}\`);
    return ${pascal}Schema.parse(response.data);
  },

  create: async (data: Create${pascal}DTO): Promise<${pascal}> => {
    Create${pascal}Schema.parse(data);
    const response = await apiClient.post('/${pluralKebab}', data);
    return ${pascal}Schema.parse(response.data);
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(\`/${pluralKebab}/\${id}\`);
  },
};
`,

    [path.join(frontendDir, 'pages', `${pluralPascal}Page.tsx`)]: `import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ${camel}Api, ${pascal} } from '../api/${camel}Api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

export default function ${pluralPascal}Page() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');

  const { data: items = [], isLoading } = useQuery<${pascal}[]>({
    queryKey: ['${pluralKebab}'],
    queryFn: () => ${camel}Api.list(),
  });

  const createMutation = useMutation({
    mutationFn: (newName: string) => ${camel}Api.create({ name: newName }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['${pluralKebab}'] });
      setName('');
      toast.success('${pascal} created successfully');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to create ${camel}');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => ${camel}Api.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['${pluralKebab}'] });
      toast.success('${pascal} deleted');
    },
  });

  return (
    <div className="container mx-auto p-6 max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">${pluralPascal}</h1>
          <p className="text-muted-foreground">Manage your workspace ${pluralCamel}.</p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) createMutation.mutate(name.trim());
        }}
        className="flex gap-3"
      >
        <Input
          placeholder="New ${camel} name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" disabled={createMutation.isPending || !name.trim()}>
          Create
        </Button>
      </form>

      {isLoading ? (
        <p className="text-muted-foreground">Loading ${pluralCamel}...</p>
      ) : items.length === 0 ? (
        <div className="p-8 border border-dashed rounded-lg text-center text-muted-foreground">
          No ${pluralCamel} yet. Create one above to get started.
        </div>
      ) : (
        <div className="border rounded-lg divide-y">
          {items.map((item) => (
            <div key={item.id} className="p-4 flex items-center justify-between">
              <div>
                <p className="font-medium">{item.name}</p>
                {item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}
              </div>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => deleteMutation.mutate(item.id)}
              >
                Delete
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
`,
  };

  if (isCleanup) {
    console.log(`[cleanup] Cleaning up feature: ${pascal}`);
    for (const filePath of Object.keys(filesMap)) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log(`[cleanup] Removed ${path.relative(ROOT_DIR, filePath)}`);
      }
    }
    if (fs.existsSync(frontendDir)) {
      fs.rmSync(frontendDir, { recursive: true, force: true });
      console.log(`[cleanup] Removed ${path.relative(ROOT_DIR, frontendDir)}`);
    }

    // Unwire SharedUserRepository
    if (fs.existsSync(sharedRepoFile)) {
      let content = fs.readFileSync(sharedRepoFile, 'utf-8');
      content = content
        .replace(new RegExp(`import { Sqlite${pascal}Repository } from '\\./Sqlite${pascal}Repository';\\n?`, 'g'), '')
        .replace(new RegExp(`import { Pg${pascal}Repository } from '\\./Pg${pascal}Repository';\\n?`, 'g'), '')
        .replace(new RegExp(`export const ${camel}Repository = isPostgresActive\\n  \\? new Pg${pascal}Repository\\(\\)\\n  : new Sqlite${pascal}Repository\\(\\);\\n?`, 'g'), '');
      fs.writeFileSync(sharedRepoFile, content);
      console.log(`[cleanup] Unwired from SharedUserRepository.ts`);
    }

    // Unwire app.ts
    if (fs.existsSync(appFile)) {
      let content = fs.readFileSync(appFile, 'utf-8');
      content = content
        .replace(new RegExp(`import { ${camel}Routes } from '\\./api/routes/${camel}Routes';\\n?`, 'g'), '')
        .replace(new RegExp(`v1Router\\.use\\('/${pluralKebab}', ${camel}Routes\\);\\n?`, 'g'), '');
      fs.writeFileSync(appFile, content);
      console.log(`[cleanup] Unwired from server/app.ts`);
    }

    // Unwire tenancy-guard.test.ts
    if (fs.existsSync(tenancyTestFile)) {
      let content = fs.readFileSync(tenancyTestFile, 'utf-8');
      content = content.replace(
        new RegExp(`\\s+'${camel}Routes\\.ts': { scoped: true, reason: '[^']+' },\\n?`, 'g'),
        '\n'
      );
      fs.writeFileSync(tenancyTestFile, content);
      console.log(`[cleanup] Unwired from server/tenancy-guard.test.ts`);
    }

    return;
  }

  // CREATE files
  console.log(`[codegen] Generating feature: ${pascal}`);
  for (const [filePath, content] of Object.entries(filesMap)) {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, content, 'utf-8');
    console.log(`[codegen] Created ${path.relative(ROOT_DIR, filePath)}`);
  }

  // Wire into SharedUserRepository.ts
  if (fs.existsSync(sharedRepoFile)) {
    let content = fs.readFileSync(sharedRepoFile, 'utf-8');
    const sqliteImport = `import { Sqlite${pascal}Repository } from './Sqlite${pascal}Repository';`;
    const pgImport = `import { Pg${pascal}Repository } from './Pg${pascal}Repository';`;
    const repoExport = `export const ${camel}Repository = isPostgresActive\n  ? new Pg${pascal}Repository()\n  : new Sqlite${pascal}Repository();`;

    if (!content.includes(sqliteImport)) {
      content = `${sqliteImport}\n${pgImport}\n` + content;
    }
    if (!content.includes(`export const ${camel}Repository`)) {
      content = content + `\n${repoExport}\n`;
    }
    fs.writeFileSync(sharedRepoFile, content);
    console.log(`[codegen] Wired into SharedUserRepository.ts`);
  }

  // Wire into server/app.ts
  if (fs.existsSync(appFile)) {
    let content = fs.readFileSync(appFile, 'utf-8');
    const routeImport = `import { ${camel}Routes } from './api/routes/${camel}Routes';`;
    const routeMount = `v1Router.use('/${pluralKebab}', ${camel}Routes);`;

    if (!content.includes(routeImport)) {
      content = content.replace(
        /(import { webhookRoutes } from '\.\/api\/routes\/webhookRoutes';)/,
        `$1\n${routeImport}`
      );
    }
    if (!content.includes(routeMount)) {
      content = content.replace(
        /(v1Router\.use\('\/webhooks', webhookRoutes\);)/,
        `$1\n${routeMount}`
      );
    }
    fs.writeFileSync(appFile, content);
    console.log(`[codegen] Wired into server/app.ts`);
  }

  // Wire into server/tenancy-guard.test.ts POLICY
  if (fs.existsSync(tenancyTestFile)) {
    let content = fs.readFileSync(tenancyTestFile, 'utf-8');
    const policyEntry = `      '${camel}Routes.ts': { scoped: true, reason: '${pascal} management scoped to caller workspace' },`;

    if (!content.includes(`'${camel}Routes.ts':`)) {
      content = content.replace(
        /('webhookRoutes\.ts': [^}]+},)/,
        `$1\n${policyEntry}`
      );
      fs.writeFileSync(tenancyTestFile, content);
      console.log(`[codegen] Wired into server/tenancy-guard.test.ts`);
    }
  }

  console.log(`[codegen] Successfully generated feature: ${pascal}`);
}

const args = process.argv.slice(2);
const cleanupFlag = args.includes('--clean') || args.includes('--delete') || args.includes('--cleanup');
const entityArg = args.find((a) => !a.startsWith('--'));

if (!entityArg) {
  console.error('Usage: npm run gen:feature -- <EntityName> [--cleanup]');
  process.exit(1);
}

generateFeature(entityArg, cleanupFlag);
