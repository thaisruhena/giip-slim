import estilos from './TelaEmConstrucao.module.css';

interface Props {
  titulo: string;
  descricao: string;
  etapa: string;
}

/** Tela com título e aviso de "em construção", usada enquanto a etapa correspondente não chega. */
export function TelaEmConstrucao({ titulo, descricao, etapa }: Props) {
  return (
    <section className={estilos.tela} aria-labelledby="titulo-tela">
      <h1 id="titulo-tela" className="titulo-tela">
        {titulo}
      </h1>
      <p className={estilos.descricao}>{descricao}</p>
      <div className={estilos.cartao}>
        <span className="rotulo">Em construção</span>
        <p>Esta tela será construída na {etapa}.</p>
      </div>
    </section>
  );
}
