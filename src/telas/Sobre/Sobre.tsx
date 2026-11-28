import { supabaseConfigurado } from '../../dados/supabase';
import { formatarDataHoraBuild, lerInfoBuild } from '../../dominio/infoBuild';
import estilos from './Sobre.module.css';

/** Mostra versão e data do build, para conferir se a publicação atualizou. Aberta sem login. */
export function Sobre() {
  const info = lerInfoBuild();

  return (
    <section className={estilos.tela} aria-labelledby="titulo-tela">
      <h1 id="titulo-tela" className="titulo-tela">
        Sobre
      </h1>
      <p className={estilos.descricao}>
        Banco de Projetos da GIIP · SPGG · Governo do Estado do Rio Grande do Sul. Análise ex ante
        simplificada de projetos de investimento.
      </p>

      <dl className={estilos.lista}>
        <div className={estilos.item}>
          <dt className="rotulo">Versão</dt>
          <dd className="numero">{info.versao}</dd>
        </div>
        <div className={estilos.item}>
          <dt className="rotulo">Publicado em</dt>
          <dd className="numero">
            <time dateTime={info.dataBuild}>{formatarDataHoraBuild(info.dataBuild)}</time>
          </dd>
        </div>
        <div className={estilos.item}>
          <dt className="rotulo">Código da publicação</dt>
          <dd className={estilos.mono}>{info.commit}</dd>
        </div>
        <div className={estilos.item}>
          <dt className="rotulo">Ligação com o banco</dt>
          <dd>{supabaseConfigurado ? 'Configurada' : 'Não configurada'}</dd>
        </div>
      </dl>
    </section>
  );
}
