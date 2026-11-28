import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import estilos from './RotaProtegida.module.css';

/** Só deixa passar quem está logado e ativo na equipe. Sem sessão, vai para Entrar. */
export function RotaProtegida() {
  const { estado, sair, tentarDeNovo } = useAuth();
  const local = useLocation();

  if (estado === 'carregando' || estado === 'verificando') {
    return (
      <p className={estilos.aviso} role="status">
        Conferindo seu acesso…
      </p>
    );
  }

  if (estado === 'erro') {
    return (
      <div className={estilos.aviso} role="alert">
        <p>Não foi possível conferir seu acesso agora. Verifique a internet e tente de novo.</p>
        <div className={estilos.acoes}>
          <button type="button" className="botao botao-primario" onClick={tentarDeNovo}>
            Tentar de novo
          </button>
          <button type="button" className="botao" onClick={() => void sair()}>
            Sair
          </button>
        </div>
      </div>
    );
  }

  if (estado !== 'autorizado') {
    return <Navigate to="/entrar" replace state={{ de: local.pathname }} />;
  }

  return <Outlet />;
}
