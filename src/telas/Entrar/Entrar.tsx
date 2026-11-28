import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import { enderecoDeRetorno, supabase } from '../../dados/supabase';
import { mensagemErroEnvioLink } from '../../dominio/mensagensLogin';
import estilos from './Entrar.module.css';

type Situacao =
  | { tipo: 'parado' }
  | { tipo: 'enviando' }
  | { tipo: 'enviado'; email: string }
  | { tipo: 'erro'; mensagem: string };

/** Login por link mágico. Só e-mails já cadastrados recebem o link (shouldCreateUser: false). */
export function Entrar() {
  const { estado, aviso, limparAviso } = useAuth();
  const local = useLocation();
  const [email, setEmail] = useState('');
  const [situacao, setSituacao] = useState<Situacao>({ tipo: 'parado' });

  if (estado === 'autorizado') {
    const destino = (local.state as { de?: string } | null)?.de ?? '/painel';
    return <Navigate to={destino === '/entrar' ? '/painel' : destino} replace />;
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!supabase) return;
    const emailLimpo = email.trim().toLowerCase();
    if (!emailLimpo) {
      setSituacao({ tipo: 'erro', mensagem: 'Digite seu e-mail para receber o link de acesso.' });
      return;
    }
    limparAviso();
    setSituacao({ tipo: 'enviando' });
    const { error } = await supabase.auth.signInWithOtp({
      email: emailLimpo,
      options: { shouldCreateUser: false, emailRedirectTo: enderecoDeRetorno() },
    });
    if (error) {
      setSituacao({ tipo: 'erro', mensagem: mensagemErroEnvioLink(error) });
    } else {
      setSituacao({ tipo: 'enviado', email: emailLimpo });
    }
  }

  const ocupado = situacao.tipo === 'enviando' || estado === 'carregando' || estado === 'verificando';

  return (
    <section className={estilos.tela} aria-labelledby="titulo-tela">
      <h1 id="titulo-tela" className="titulo-tela">
        Entrar
      </h1>
      <p className={estilos.descricao}>
        Acesso restrito à equipe GIIP. Digite seu e-mail e enviaremos um link de acesso.
      </p>

      {!supabase ? (
        <div className={`${estilos.mensagem} ${estilos.erro}`} role="alert">
          O site ainda não está ligado ao banco de dados. Confira as variáveis VITE_SUPABASE_URL e
          VITE_SUPABASE_PUBLISHABLE_KEY nas configurações do repositório e publique de novo.
        </div>
      ) : situacao.tipo === 'enviado' ? (
        <div className={estilos.cartao}>
          <div className={`${estilos.mensagem} ${estilos.sucesso}`} role="status">
            Enviamos um link de acesso para <strong>{situacao.email}</strong>. Abra o e-mail{' '}
            <strong>neste mesmo navegador</strong> e clique no link para entrar.
          </div>
          <button type="button" className="botao" onClick={() => setSituacao({ tipo: 'parado' })}>
            Usar outro e-mail
          </button>
        </div>
      ) : (
        <form className={estilos.cartao} onSubmit={(e) => void enviar(e)} noValidate>
          {aviso && (
            <div className={`${estilos.mensagem} ${estilos.erro}`} role="alert">
              {aviso}
            </div>
          )}
          {situacao.tipo === 'erro' && (
            <div className={`${estilos.mensagem} ${estilos.erro}`} role="alert">
              {situacao.mensagem}
            </div>
          )}
          <div className={estilos.campo}>
            <label htmlFor="email" className="rotulo">
              E-mail
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              className={estilos.entrada}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@exemplo.gov.br"
            />
          </div>
          <button type="submit" className="botao botao-primario" disabled={ocupado}>
            {situacao.tipo === 'enviando' ? 'Enviando…' : 'Enviar link de acesso'}
          </button>
        </form>
      )}

      <p className={estilos.rodape}>
        <Link to="/sobre">Sobre esta versão</Link>
      </p>
    </section>
  );
}
