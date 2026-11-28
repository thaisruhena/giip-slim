// Formatos no padrão brasileiro. Use estes helpers em vez de formatar à mão (CLAUDE.md).

const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const comCentavos = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "R$ 1.669.054" (ou "R$ 1.669.054,52" com centavos). Vazio vira "—". */
export function formatarMoeda(valor: number | null | undefined, opcoes: { centavos?: boolean } = {}): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return '—';
  const texto = (opcoes.centavos ? comCentavos : inteiro).format(Math.abs(valor));
  return `${valor < 0 ? '−' : ''}R$ ${texto}`;
}

/** Valores grandes em painéis: "R$ 11,2 mi", "R$ 1,5 bi". */
export function formatarMoedaCurta(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return '—';
  const abs = Math.abs(valor);
  const fmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  if (abs >= 1e9) return `R$ ${fmt.format(valor / 1e9)} bi`;
  if (abs >= 1e6) return `R$ ${fmt.format(valor / 1e6)} mi`;
  if (abs >= 1e3) return `R$ ${fmt.format(valor / 1e3)} mil`;
  return formatarMoeda(valor);
}

/** Fração para percentual: 0,2058 → "20,6%". */
export function formatarPercentual(fracao: number | null | undefined, casas = 1): string {
  if (fracao === null || fracao === undefined || !Number.isFinite(fracao)) return '—';
  const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  return `${fmt.format(fracao * 100)}%`;
}

/** Número simples com separador de milhar: 1669054.5 → "1.669.054,5". */
export function formatarNumero(valor: number | null | undefined, casas = 2): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return '—';
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: casas }).format(valor);
}

/**
 * Data no formato dd/mm/aaaa.
 * Aceita "2026-11-28" (data pura, sem mexer no fuso) ou data e hora ISO (mostrada no horário de Brasília).
 */
export function formatarData(valor: string | Date | null | undefined): string {
  if (!valor) return '—';
  if (typeof valor === 'string') {
    const pura = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
    if (pura) return `${pura[3]}/${pura[2]}/${pura[1]}`;
  }
  const data = typeof valor === 'string' ? new Date(valor) : valor;
  if (Number.isNaN(data.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(data);
}

/** Data e hora: "28/11/2026 às 18:30" (horário de Brasília). */
export function formatarDataHora(valor: string | Date | null | undefined): string {
  if (!valor) return '—';
  const data = typeof valor === 'string' ? new Date(valor) : valor;
  if (Number.isNaN(data.getTime())) return '—';
  const hora = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  }).format(data);
  return `${formatarData(data)} às ${hora}`;
}

/**
 * Lê um número digitado no padrão brasileiro ou internacional.
 * "1.669.054,52" → 1669054.52 · "1669054.52" → 1669054.52 · "R$ 10.000.000" → 10000000.
 * Um único ponto seguido de exatamente 3 dígitos é lido como milhar ("10.000" → 10000).
 * Devolve null se o texto não for um número.
 */
export function lerNumero(texto: string | null | undefined): number | null {
  if (texto === null || texto === undefined) return null;
  let s = texto.replace(/R\$/gi, '').replace(/[\s\u00a0]/g, '').trim();
  if (s === '') return null;

  let negativo = false;
  if (/^[-−]/.test(s)) {
    negativo = true;
    s = s.slice(1);
  }
  if (!/^[\d.,]+$/.test(s)) return null;

  const virgulas = (s.match(/,/g) ?? []).length;
  const pontos = (s.match(/\./g) ?? []).length;

  if (virgulas > 1) return null;
  if (virgulas === 1) {
    // Vírgula decimal; pontos só como milhar, em grupos de 3.
    const [parteInteira = '', decimais = ''] = s.split(',');
    if (pontos > 0 && !/^\d{1,3}(\.\d{3})+$/.test(parteInteira)) return null;
    s = `${parteInteira.replace(/\./g, '')}.${decimais}`;
  } else if (pontos > 1) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(s)) return null;
    s = s.replace(/\./g, '');
  } else if (pontos === 1 && /^\d{1,3}\.\d{3}$/.test(s)) {
    s = s.replace('.', '');
  }

  if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return null;
  const numero = Number(s);
  if (!Number.isFinite(numero)) return null;
  return negativo ? -numero : numero;
}

/** Data de hoje (horário de Brasília) no formato "aaaa-mm-dd". */
export function hojeISO(agora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(agora);
  return partes; // en-CA já sai como aaaa-mm-dd
}

/** Dias inteiros entre uma data/hora ISO e agora (mínimo 0). */
export function diasDesde(iso: string | null | undefined, agora: Date = new Date()): number | null {
  if (!iso) return null;
  const inicio = new Date(iso);
  if (Number.isNaN(inicio.getTime())) return null;
  return Math.max(0, Math.floor((agora.getTime() - inicio.getTime()) / 86_400_000));
}
