import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BancoProjetos } from '../telas/BancoProjetos/BancoProjetos';
import { Entrar } from '../telas/Entrar/Entrar';
import { Painel } from '../telas/Painel/Painel';
import { Parametros } from '../telas/Parametros/Parametros';
import { Sobre } from '../telas/Sobre/Sobre';
import { AuthProvider } from './AuthProvider';
import { Layout } from './Layout';
import { RotaProtegida } from './RotaProtegida';

// HashRouter: o GitHub Pages não reescreve rotas, então elas ficam depois do # (".../giip-slim/#/painel").
export function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/entrar" element={<Entrar />} />
            <Route path="/sobre" element={<Sobre />} />
            <Route element={<RotaProtegida />}>
              <Route path="/painel" element={<Painel />} />
              <Route path="/projetos" element={<BancoProjetos />} />
              <Route path="/parametros" element={<Parametros />} />
            </Route>
            <Route path="*" element={<Navigate to="/painel" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}
