import estilos from './GrupoMarcar.module.css';

interface Props {
  legenda: string;
  opcoes: string[];
  valor: string[];
  aoMudar: (valor: string[]) => void;
  dica?: string;
}

/** Lista de caixas de marcar (escolha múltipla), com legenda acessível. */
export function GrupoMarcar({ legenda, opcoes, valor, aoMudar, dica }: Props) {
  const alternar = (opcao: string) =>
    aoMudar(valor.includes(opcao) ? valor.filter((v) => v !== opcao) : [...valor, opcao]);

  // Valores já salvos que saíram da lista continuam visíveis
  const todas = [...opcoes, ...valor.filter((v) => !opcoes.includes(v))];

  return (
    <fieldset className={estilos.grupo}>
      <legend className="rotulo">{legenda}</legend>
      {todas.length === 0 ? (
        <p className={estilos.dica}>Nenhuma opção cadastrada em Parâmetros.</p>
      ) : (
        <div className={estilos.opcoes}>
          {todas.map((opcao) => (
            <label key={opcao} className={estilos.opcao}>
              <input type="checkbox" checked={valor.includes(opcao)} onChange={() => alternar(opcao)} />
              {opcao}
            </label>
          ))}
        </div>
      )}
      {dica && <p className={estilos.dica}>{dica}</p>}
    </fieldset>
  );
}
