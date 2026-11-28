// Informações do build (versão, data e commit), injetadas pelo vite.config.ts.

declare const __VERSAO_APP__: string;
declare const __DATA_BUILD__: string;
declare const __COMMIT_BUILD__: string;

export interface InfoBuild {
  versao: string;
  dataBuild: string; // ISO 8601
  commit: string;
}

export function lerInfoBuild(): InfoBuild {
  return {
    versao: __VERSAO_APP__,
    dataBuild: __DATA_BUILD__,
    commit: __COMMIT_BUILD__,
  };
}

/** Data e hora no padrão brasileiro, no fuso de Brasília: "28/11/2026 às 18:30". */
export function formatarDataHoraBuild(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  const fuso = 'America/Sao_Paulo';
  const dia = new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(data);
  const hora = new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    hour: '2-digit',
    minute: '2-digit',
  }).format(data);
  return `${dia} às ${hora}`;
}
