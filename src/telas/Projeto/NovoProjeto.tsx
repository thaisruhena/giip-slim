import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useParametros } from '../../app/ParametrosProvider';
import { Aviso } from '../../componentes/Aviso';
import { mensagemDeErro } from '../../dados/cliente';
import { criarProjeto } from '../../dados/projetos';
import estilos from './Projeto.module.css';

/** Cadastro mínimo (nome e órgão); o resto da identificação e os 12 campos ficam na ficha. */
export function NovoProjeto() {
  const { orgaos } = useParametros();
  const navegar = useNavigate();
  const [nome, setNome] = useState('');
  const [orgao, setOrgao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function criar(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim() || !orgao) {
      setErro('Informe o nome do projeto e o órgão proponente.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const id = await criarProjeto(nome, orgao);
      navegar(`/projetos/${id}/ficha`, { replace: true });
    } catch (err) {
      setErro(mensagemDeErro(err));
      setEnviando(false);
    }
  }

  return (
    <section className={estilos.novo} aria-labelledby="titulo-tela">
      <p className={estilos.migalha}>
        <Link to="/projetos">Banco de Projetos</Link> / Novo projeto
      </p>
      <h1 id="titulo-tela" className="titulo-tela">
        Novo projeto
      </h1>
      <p className={estilos.descricao}>
        Comece pelo nome e pelo órgão. Depois você preenche a ficha-perfil, que pode ser salva incompleta.
      </p>
      <form className={`cartao ${estilos.formNovo}`} onSubmit={(e) => void criar(e)} noValidate>
        <div className={estilos.campoNovo}>
          <label htmlFor="nome" className="rotulo">
            Nome do projeto
          </label>
          <input id="nome" className="entrada" value={nome} onChange={(e) => setNome(e.target.value)} required />
        </div>
        <div className={estilos.campoNovo}>
          <label htmlFor="orgao" className="rotulo">
            Órgão proponente
          </label>
          <select id="orgao" className="entrada" value={orgao} onChange={(e) => setOrgao(e.target.value)} required>
            <option value="">Escolha…</option>
            {orgaos.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <div className={estilos.acoesNovo}>
          <Link to="/projetos" className="botao">
            Cancelar
          </Link>
          <button type="submit" className="botao botao-primario" disabled={enviando}>
            {enviando ? 'Criando…' : 'Criar e abrir a ficha'}
          </button>
        </div>
      </form>
    </section>
  );
}
