/** Repo deletado, tornado privado, ou ID nunca existiu. Chamador marca `active = false`. */
export class GithubNotFoundError extends Error {
  constructor(public readonly identifier: string) {
    super(`${identifier} não encontrado (404)`);
    this.name = 'GithubNotFoundError';
  }
}

/** Bloqueado por questão legal (DMCA etc.). Chamador marca `active = false`. */
export class GithubGoneError extends Error {
  constructor(public readonly identifier: string) {
    super(`${identifier} indisponível por motivo legal (451)`);
    this.name = 'GithubGoneError';
  }
}

/** Interrompe o job inteiro; nunca continua consumindo a cota limitada. */
export class GithubRateLimitError extends Error {
  constructor(public readonly retryAt: Date) {
    super(`GitHub quota protected until ${retryAt.toISOString()}`);
    this.name = 'GithubRateLimitError';
  }
}
