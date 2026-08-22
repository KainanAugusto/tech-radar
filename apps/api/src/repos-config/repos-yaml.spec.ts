import { parseReposYaml } from './repos-yaml';

describe('parseReposYaml', () => {
  it('parseia entradas válidas e separa owner/name', () => {
    const yaml = `
version: 1
repositories:
  - { repo: honojs/hono, categories: [BACKEND, WEB] }
  - { repo: vercel/next.js, categories: [FRONTEND, FULLSTACK] }
`;
    const entries = parseReposYaml(yaml);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toEqual({
      owner: 'honojs',
      name: 'hono',
      repo: 'honojs/hono',
      categories: ['BACKEND', 'WEB'],
    });
  });

  it('rejeita entrada duplicada (case-insensitive)', () => {
    const yaml = `
version: 1
repositories:
  - { repo: honojs/hono, categories: [BACKEND] }
  - { repo: HonoJS/Hono, categories: [WEB] }
`;
    expect(() => parseReposYaml(yaml)).toThrow(/duplicada/i);
  });

  it('rejeita categoria inválida', () => {
    const yaml = `
version: 1
repositories:
  - { repo: honojs/hono, categories: [NOT_A_REAL_CATEGORY] }
`;
    expect(() => parseReposYaml(yaml)).toThrow();
  });

  it('rejeita repo sem "/"', () => {
    const yaml = `
version: 1
repositories:
  - { repo: honojs-hono, categories: [BACKEND] }
`;
    expect(() => parseReposYaml(yaml)).toThrow();
  });

  it('rejeita repo com mais de um "/"', () => {
    const yaml = `
version: 1
repositories:
  - { repo: a/b/c, categories: [BACKEND] }
`;
    expect(() => parseReposYaml(yaml)).toThrow();
  });

  it('rejeita entrada sem categorias', () => {
    const yaml = `
version: 1
repositories:
  - { repo: honojs/hono, categories: [] }
`;
    expect(() => parseReposYaml(yaml)).toThrow();
  });

  it('rejeita version diferente de 1', () => {
    const yaml = `
version: 2
repositories: []
`;
    expect(() => parseReposYaml(yaml)).toThrow();
  });

  it('aceita lista vazia de repositórios', () => {
    const yaml = `
version: 1
repositories: []
`;
    expect(parseReposYaml(yaml)).toEqual([]);
  });
});
