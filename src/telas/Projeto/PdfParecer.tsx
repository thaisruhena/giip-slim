import { useState } from 'react';
import { Aviso } from '../../componentes/Aviso';
import { guardarPdfParecer } from '../../dados/anexos';
import { mensagemDeErro } from '../../dados/cliente';
import type { Parecer, Versao } from '../../dados/projetos';
import { hojeISO } from '../../dominio/formatos';
import { useProjeto } from './Projeto';

/**
 * Gera o PDF do parecer no navegador e o guarda no histórico.
 * A biblioteca de PDF é grande: só é baixada quando alguém clica no botão.
 */
export function GerarPdfParecer({ parecer, versao, aoGerar }: { parecer: Parecer; versao?: Versao; aoGerar: () => void }) {
  const { projeto, condicoes } = useProjeto();
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function gerar() {
    if (!versao) {
      setErro('A versão analisada não foi encontrada.');
      return;
    }
    setGerando(true);
    setErro(null);
    try {
      const { gerarBlobParecer } = await import('./documentoParecer');
      const blob = await gerarBlobParecer({
        projeto,
        parecer,
        versao,
        condicoes: condicoes.filter((c) => c.parecer_id === parecer.id),
        geradoEm: new Date().toISOString(),
      });
      const nome = `parecer-portao${parecer.portao}-${parecer.tipo}-v${versao.numero}-${hojeISO()}.pdf`;
      await guardarPdfParecer(parecer.id, projeto.id, versao.id, blob, nome);
      aoGerar();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setGerando(false);
    }
  }

  return (
    <>
      <button type="button" className="botao botao-pequeno" onClick={() => void gerar()} disabled={gerando}>
        {gerando ? 'Gerando PDF…' : 'Gerar PDF do parecer'}
      </button>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </>
  );
}
