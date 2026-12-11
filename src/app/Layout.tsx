import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import estilos from './Layout.module.css';

const itensMenu = [
  { para: '/painel', rotulo: 'Painel' },
  { para: '/projetos', rotulo: 'Banco de Projetos' },
  { para: '/carteira', rotulo: 'Carteira' },
  { para: '/parametros', rotulo: 'Parâmetros' },
];

function classeLink({ isActive }: { isActive: boolean }): string {
  return [estilos.link, isActive && estilos.ativo].filter(Boolean).join(' ');
}

/** Barra lateral estreita + conteúdo (até 1200px) + rodapé. */
export function Layout() {
  const { estado, email, sair } = useAuth();
  const autorizado = estado === 'autorizado';

  return (
    <div className={estilos.moldura}>
      <aside className={estilos.lateral}>
        <div className={estilos.marca}>
          <span className={estilos.nome}>GIIP Slim</span>
          <span className={estilos.subtitulo}>Banco de Projetos</span>
        </div>

        <nav aria-label="Menu principal" className={estilos.menu}>
          {autorizado ? (
            itensMenu.map((item) => (
              <NavLink key={item.para} to={item.para} className={classeLink}>
                {item.rotulo}
              </NavLink>
            ))
          ) : (
            <NavLink to="/entrar" className={classeLink}>
              Entrar
            </NavLink>
          )}
        </nav>

        <div className={estilos.base}>
          <NavLink to="/sobre" className={classeLink}>
            Sobre
          </NavLink>
          {autorizado && email && (
            <div className={estilos.usuario}>
              <span className={estilos.email} title={email}>
                {email}
              </span>
              <button type="button" className={estilos.sair} onClick={() => void sair()}>
                Sair
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className={estilos.coluna}>
        <main className={estilos.conteudo}>
          <Outlet />
        </main>
        <footer className={estilos.rodape}>SPGG · Governo do Estado do Rio Grande do Sul · versão 1</footer>
      </div>
    </div>
  );
}
